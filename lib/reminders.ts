import { alerts, type Store, template } from "./pharma";
import type { Db } from "./service";
export type Notice = {
  id: string;
  store: string;
  kind: string;
  to: string;
  text: string;
};
export function notices(s: Store, email: string, at: number): Notice[] {
  if (template(s.id) || s.status !== "Active" || !email) return [];
  return alerts(s, at)
    .filter((a) => a.kind !== "stock-expired")
    .map((a) => ({
      id: [s.id, a.kind, a.day].join("/"),
      store: s.id,
      kind: a.kind,
      to: email,
      text:
        s.profile.name +
        " — " +
        a.text +
        ". Sign in to PharmaConnect and review your records. No information has been published automatically.",
    }));
}
export async function deliver(
  db: Db,
  n: Notice,
  send: (n: Notice) => Promise<void>,
) {
  const taken = await db.all<{ id: string }>([
    "INSERT INTO notifications(id,store,kind,lease_until) VALUES(?,?,?,now()+interval '15 minutes') ON CONFLICT(id) DO UPDATE SET lease_until=excluded.lease_until WHERE notifications.sent_at IS NULL AND notifications.lease_until<=now() RETURNING id",
    n.id,
    n.store,
    n.kind,
  ]);
  if (!taken.length) return false;
  try {
    await send(n);
    await db.batch([
      ["UPDATE notifications SET sent_at=now() WHERE id=?", n.id],
    ]);
    return true;
  } catch (e) {
    await db.batch([
      [
        "UPDATE notifications SET lease_until=now() WHERE id=? AND sent_at IS NULL",
        n.id,
      ],
    ]);
    throw e;
  }
}
export async function runReminders(
  db: Db,
  send: (n: Notice) => Promise<void>,
  at = Date.now(),
) {
  let sent = 0,
    failed = 0,
    after = "";
  while (true) {
    const rows = await db.all<{
      id: string;
      email: string;
      data: string;
      published: string | null;
    }>([
      "SELECT p.id,u.email,p.data,v.published FROM pc_pharmacies p JOIN auth.users u ON u.id::text=p.owner LEFT JOIN pc_versions v ON v.id=p.live AND v.store=p.id WHERE p.active=1 AND u.email_confirmed_at IS NOT NULL AND p.id>? ORDER BY p.id LIMIT 50",
      after,
    ]);
    if (!rows.length) break;
    for (const r of rows) {
      const s = {
        ...JSON.parse(r.data),
        inventory: [],
        published: r.published ? { date: r.published } : null,
      };
      for (const n of notices(s, r.email, at)) {
        try {
          if (await deliver(db, n, send)) sent++;
        } catch {
          failed++;
        }
      }
      after = r.id;
    }
    if (rows.length < 50) break;
  }
  return { sent, failed };
}
