import { customerSession, operatorSession } from "./customer-auth";
import { operatorIdentity, permittedEmail, personalMode } from "./access";
import { vault } from "./vault";
import postgres from "postgres";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Db, Query } from "./service";
import { pg } from "../production/sql";

export const baseDomain = process.env.BASE_DOMAIN || "";
export const cookieName = "pc_auth",
  operatorCookie = "pc_operator";
export function authentication() {
  return createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
export async function identify(operator = false) {
  const token = (await cookies()).get(
    operator ? operatorCookie : cookieName,
  )?.value;
  if (!token) return null;
  if (token.startsWith("pc1."))
    return operator ? null : customerSession(database(), token);
  const {
    data: { user },
    error,
  } = await authentication().auth.getUser(token);
  if (
    error ||
    !user?.email ||
    !user.email_confirmed_at ||
    !permittedEmail(user.email)
  )
    return null;
  const tester = operatorIdentity(user.id, user.email);
  if (
    operator &&
    (!tester || !(await operatorSession(database(), token, user.id)))
  )
    return null;
  return {
    id: user.id,
    email: user.email.toLowerCase(),
    name: user.email.split("@")[0],
    admin: operator,
    tester,
  };
}
let pool: ReturnType<typeof postgres> | undefined;
function connect() {
  if (!process.env.DATABASE_URL) throw Error("Configure DATABASE_URL");
  return (pool ??= postgres(process.env.DATABASE_URL, {
    prepare: false,
    max: 2,
    idle_timeout: 10,
    connect_timeout: 8,
    ssl:
      process.env.NODE_ENV === "production"
        ? {
            rejectUnauthorized: true,
            ...(process.env.DATABASE_CA
              ? { ca: process.env.DATABASE_CA.replaceAll("\\n", "\n") }
              : {}),
          }
        : undefined,
  }));
}
export function database(): Db {
  const run = async (rows: Query[]) =>
    connect().begin(async (tx) => {
      await tx.unsafe("SET LOCAL search_path TO pharma, pg_catalog");
      const results = [];
      for (const q of rows) {
        const { sql, params } = pg(q);
        results.push(await tx.unsafe(sql, params));
      }
      return results;
    });
  return {
    vault,
    async all<T>(q: Query) {
      return (await run([q]))[0] as unknown as T[];
    },
    async batch(rows) {
      return (await run(rows)).map((r) => r.count);
    },
  };
}

export const configured =
  process.env.DEMO_ONLY === "false" &&
  Boolean(
    (!personalMode() ||
      (process.env.PERSONAL_TEST_EMAIL && process.env.APP_ORIGIN)) &&
      process.env.DATABASE_URL &&
      process.env.SUPABASE_PUBLISHABLE_KEY &&
      process.env.SUPABASE_URL,
  );
