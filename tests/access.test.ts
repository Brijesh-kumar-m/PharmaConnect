import { it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { permittedEmail } from "../lib/access";

const email = "tester@example.test",
  origin = "https://workspace.example.test";
const form = (address: string, action = "link") =>
  new Request(origin + "/api/auth", {
    method: "POST",
    headers: { origin, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ email: address, action }),
  });
beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("DEMO_ONLY", "false");
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("PERSONAL_TEST_ONLY", "true");
  vi.stubEnv("PERSONAL_TEST_EMAIL", email);
  vi.stubEnv("SUPABASE_URL", "https://id.example.test");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-test-key");
  vi.stubEnv("DATABASE_URL", "postgres://localhost/test");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("restricts personal login before making an external request and denies absent configuration", async () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const { POST } = await import("../app/api/auth/route");
  expect(
    (await POST(form("else@example.test"))).headers.get("location"),
  ).toContain("invalid");
  expect(
    (await POST(form(email, "register"))).headers.get("location"),
  ).toContain("invalid");
  expect(fetcher).not.toHaveBeenCalled();
  expect(permittedEmail(email.toUpperCase())).toBe(true);
  vi.stubEnv("PERSONAL_TEST_EMAIL", "");
  expect(permittedEmail(email)).toBe(false);
});
it("uses Supabase PKCE with an HTTP-only verifier and requires the same browser for the callback", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(
      Response.json({
        access_token: "synthetic-session",
        token_type: "bearer",
        expires_in: 3600,
        refresh_token: "synthetic",
        user: {
          id: "tester",
          email,
          email_confirmed_at: "2026-01-01T00:00:00.000Z",
        },
      }),
    );
  vi.stubGlobal("fetch", fetcher);
  const { POST } = await import("../app/api/auth/route");
  const { GET } = await import("../app/auth/confirmed/route");
  const r = await POST(form(email));
  expect(r.headers.get("location")).toBe("/login?reason=sent");
  const first = fetcher.mock.calls[0];
  expect(new URL(first[0]).searchParams.get("redirect_to")).toBe(
    origin + "/auth/confirmed",
  );
  expect(JSON.parse(first[1].body)).toMatchObject({
    email,
    code_challenge_method: "s256",
  });
  const flow = r.headers.get("set-cookie")!;
  expect(flow).toMatch(/HttpOnly/i);
  const url = origin + "/auth/confirmed?code=synthetic";
  expect((await GET(new NextRequest(url))).headers.get("location")).toContain(
    "expired",
  );
  const finish = await GET(
    new NextRequest(url, { headers: { cookie: flow.split(";")[0] } }),
  );
  expect(finish.headers.get("location")).toBe("/");
  expect(finish.headers.get("set-cookie")).toContain(
    "pc_auth=synthetic-session",
  );
  expect(finish.headers.get("set-cookie")).not.toContain("refresh_token");
  const sent = JSON.parse(fetcher.mock.calls[1][1].body).code_verifier;
  expect(sent).toMatch(/^[a-zA-Z0-9._~-]{43,128}$/);
  expect(
    JSON.parse(decodeURIComponent(flow.split(";")[0].slice("pc_flow=".length))),
  ).toBe(sent);
});
it("rejects unverified or unrelated users even when the auth provider returned a session", async () => {
  const { sessionResponse } = await import("../lib/login");
  for (const user of [
    { email },
    { email: "someone@example.test", email_confirmed_at: "today" },
  ]) {
    const r = sessionResponse(user, {
      access_token: "synthetic",
      expires_in: 3600,
    });
    expect(r.headers.get("location")).toContain("invalid");
    expect(r.headers.has("set-cookie")).toBe(false);
  }
});

it("only requests a developer link for the configured operator and never creates an operator", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({}));
  vi.stubGlobal("fetch", fetcher);
  const { POST } = await import("../app/api/auth/route");
  const wrong = await POST(form("someone@example.test", "operator"));
  expect(wrong.headers.get("location")).toBe("/admin/login?reason=sent");
  expect(fetcher).not.toHaveBeenCalled();
  const ok = await POST(form(email, "operator"));
  expect(JSON.parse(fetcher.mock.calls[0][1].body).create_user).toBe(false);
  expect(ok.headers.get("set-cookie")).toContain("pc_flow=operator.");
  const { sessionResponse } = await import("../lib/login");
  vi.stubEnv("ADMIN_USER_ID", "approved-id");
  const token = { access_token: "synthetic", expires_in: 3600 };
  expect(
    sessionResponse(
      { id: "wrong", email, email_confirmed_at: "today" },
      token,
      true,
    ).headers.has("set-cookie"),
  ).toBe(false);
  const session = sessionResponse(
    { id: "approved-id", email, email_confirmed_at: "today" },
    token,
    true,
  );
  expect(session.headers.get("location")).toBe("/admin");
  expect(session.headers.get("set-cookie")).toContain("pc_operator=");
  expect(session.headers.get("set-cookie")).not.toContain("pc_auth=");
});
it("rejects cross-site or privilege-bearing signup payloads before opening a database connection", async () => {
  const { POST } = await import("../app/api/customer/route");
  const payload = {
    username: "user_one",
    password: "example only fixture",
    action: "register",
    admin: true,
  };
  for (const src of ["https://wrong.example.test", origin]) {
    const r = await POST(
      new Request(origin + "/api/customer", {
        method: "POST",
        headers: { origin: src, "content-type": "application/json" },
        body: JSON.stringify(payload),
      }),
    );
    expect(r.status).toBe(src === origin ? 400 : 403);
    expect(r.headers.has("set-cookie")).toBe(false);
    expect(r.headers.get("cache-control")).toContain("no-store");
  }
});
