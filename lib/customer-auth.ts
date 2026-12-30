import {
  createHash,
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
} from "node:crypto";
import type { Actor, Db, Query } from "./service";

export const customerSessionSeconds = 12 * 3600;
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const secret = () => randomBytes(32).toString("base64url");
const passwordKey = (password: string, salt: string) =>
  new Promise<Buffer>((resolve, reject) => {
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    );
  });
async function encode(password: string) {
  const salt = secret();
  const key = await passwordKey(password, salt);
  return ["s1", salt, key.toString("hex")].join(":");
}
async function matches(password: string, stored?: string) {
  const [version, salt, proof] = (stored ?? "").split(":");
  const calculated = await passwordKey(password, salt || secret());
  return (
    version === "s1" &&
    !!proof &&
    proof.length === 128 &&
    timingSafeEqual(calculated, Buffer.from(proof, "hex"))
  );
}
type Customer = { id: string; username: string; password_hash: string };
type Result =
  | { token: string; recovery?: string }
  | { error: "format" | "taken" | "invalid" | "limit" | "password" };
const reserved =
  /^(admin|administrator|developer|root|pharmaconnect|support|platform|operator|system|help|security)$/;
export async function allowAttempt(
  db: Db,
  channel: string,
  ip: string,
  username: string,
) {
  const window = Math.floor(Date.now() / 600000);
  for (const [key, max] of [
    [channel + ":ip:" + ip, channel === "register" ? 8 : 40],
    [channel + ":user:" + username, 10],
  ] as const) {
    const [row] = await db.all<{ hits: number }>([
      "INSERT INTO pc_limits(id,hits,minute) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=CASE WHEN pc_limits.minute=excluded.minute THEN pc_limits.hits+1 ELSE 1 END,minute=excluded.minute RETURNING hits",
      "auth:" + hash(key),
      window,
    ]);
    if (!row || row.hits > max) return false;
  }
  return true;
}
export function revokeSession(token: string): Query {
  return ["DELETE FROM pc_login_sessions WHERE digest=?", hash(token)];
}
export function addSession(
  token: string,
  identity: string,
  portal: "customer" | "operator",
  seconds: number,
): Query {
  return [
    "INSERT INTO pc_login_sessions(digest,identity_id,portal,expires_at) VALUES(?,?,?,?)",
    hash(token),
    identity,
    portal,
    new Date(Date.now() + seconds * 1000).toISOString(),
  ];
}
export async function operatorSession(db: Db, token: string, id: string) {
  return (
    (
      await db.all([
        "SELECT 1 FROM pc_login_sessions WHERE portal='operator' AND identity_id=? AND digest=? AND expires_at>now()",
        id,
        hash(token),
      ])
    ).length === 1
  );
}
export async function customerSession(
  db: Db,
  token: string,
): Promise<Actor | null> {
  if (!/^pc1\.[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const [user] = await db.all<Pick<Customer, "id" | "username">>([
    "SELECT u.id,u.username FROM pc_login_sessions s JOIN pc_customers u ON u.id=s.identity_id WHERE s.digest=? AND s.portal='customer' AND s.expires_at>now()",
    hash(token),
  ]);
  return user
    ? {
        id: user.id,
        name: user.username,
        email: "@" + user.username,
        admin: false,
      }
    : null;
}
export async function customerLogin(
  db: Db,
  action: "register" | "login" | "reset",
  input: { username: string; password: string; recovery?: string },
  ip: string,
): Promise<Result> {
  const username = input.username.trim().toLowerCase();
  const password = input.password;
  if (!/^[a-z][a-z0-9_]{3,31}$/.test(username) || reserved.test(username))
    return { error: "format" };
  if (
    password.length < 12 ||
    password.length > 256 ||
    !password.trim() ||
    password.toLowerCase() === username
  )
    return { error: "password" };
  if (!(await allowAttempt(db, action, ip, username)))
    return { error: "limit" };
  const token = "pc1." + secret();
  const clear: Query = [
    "DELETE FROM pc_login_sessions WHERE expires_at<=now()",
  ];
  // A concurrent reset retires outstanding sessions. Compare the current proof before issuing another.
  if (action === "login") {
    const [user] = await db.all<Customer>([
      "SELECT id,username,password_hash FROM pc_customers WHERE username=?",
      username,
    ]);
    if (!(await matches(password, user?.password_hash)) || !user)
      return { error: "invalid" };
    const result = await db.batch([
      clear,
      [
        "INSERT INTO pc_login_sessions(digest,identity_id,portal,expires_at) SELECT ?,id,'customer',? FROM pc_customers WHERE id=? AND password_hash=? FOR SHARE",
        hash(token),
        new Date(Date.now() + customerSessionSeconds * 1000).toISOString(),
        user.id,
        user.password_hash,
      ],
    ]);
    return result[1] ? { token } : { error: "invalid" };
  }
  const recovery = secret(),
    proof = await encode(password),
    digest = hash(recovery);
  if (action === "register") {
    const id = "customer-" + randomUUID();
    const result = await db.batch([
      clear,
      [
        "INSERT INTO pc_customers(id,username,password_hash,recovery_hash) VALUES(?,?,?,?) ON CONFLICT(username) DO NOTHING",
        id,
        username,
        proof,
        digest,
      ],
      [
        "INSERT INTO pc_login_sessions(digest,identity_id,portal,expires_at) SELECT ?,id,'customer',? FROM pc_customers WHERE id=? AND recovery_hash=?",
        hash(token),
        new Date(Date.now() + customerSessionSeconds * 1000).toISOString(),
        id,
        digest,
      ],
    ]);
    return result[1] && result[2] ? { token, recovery } : { error: "taken" };
  }
  const [user] = await db.all<{ id: string }>([
    "SELECT id FROM pc_customers WHERE username=?",
    username,
  ]);
  if (!user || !input.recovery) return { error: "invalid" };
  const result = await db.batch([
    [
      "UPDATE pc_customers SET password_hash=?,recovery_hash=? WHERE id=? AND recovery_hash=?",
      proof,
      digest,
      user.id,
      hash(input.recovery.trim()),
    ],
    [
      "DELETE FROM pc_login_sessions WHERE identity_id=? AND EXISTS (SELECT 1 FROM pc_customers WHERE id=? AND recovery_hash=?)",
      user.id,
      user.id,
      digest,
    ],
    [
      "INSERT INTO pc_login_sessions(digest,identity_id,portal,expires_at) SELECT ?,id,'customer',? FROM pc_customers WHERE id=? AND recovery_hash=?",
      hash(token),
      new Date(Date.now() + customerSessionSeconds * 1000).toISOString(),
      user.id,
      digest,
    ],
  ]);
  return result[0] && result[2] ? { token, recovery } : { error: "invalid" };
}
