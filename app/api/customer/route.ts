import { NextResponse } from "next/server";
import { z } from "zod";
import { cookieOptions } from "../../../lib/login";
import { configured, database, cookieName } from "../../../lib/platform";
import {
  customerLogin,
  customerSessionSeconds,
} from "../../../lib/customer-auth";
import { appOrigin } from "../../../lib/origin";
const schema = z
  .object({
    action: z.enum(["register", "login", "reset"]),
    username: z.string().max(64),
    password: z.string().max(256),
    recovery: z.string().trim().max(64).optional(),
  })
  .strict();
const reply = (data: object, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
export async function POST(req: Request) {
  if (!configured) return reply({ error: "setup" }, 503);
  if (
    req.headers.get("origin") !== appOrigin(req) ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({ error: "origin" }, 403);
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(req.headers.get("content-length")) > 4096
  )
    return reply({ error: "invalid" }, 400);
  const raw = await req.text();
  if (Buffer.byteLength(raw) > 4096) return reply({ error: "invalid" }, 413);
  const parsed = schema.safeParse(
    await Promise.resolve()
      .then(() => JSON.parse(raw))
      .catch(() => null),
  );
  if (!parsed.success) return reply({ error: "invalid" }, 400);
  const ip =
    req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  try {
    const result = await customerLogin(
      database(),
      parsed.data.action,
      parsed.data,
      ip,
    );
    if ("error" in result)
      return reply(
        result,
        result.error === "limit" ? 429 : result.error === "invalid" ? 401 : 400,
      );
    const res = reply({ ok: true, recovery: result.recovery });
    res.cookies.set(cookieName, result.token, {
      ...cookieOptions,
      maxAge: customerSessionSeconds,
    });
    return res;
  } catch {
    return reply({ error: "setup" }, 503);
  }
}
