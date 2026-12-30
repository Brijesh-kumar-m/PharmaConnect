import {
  customerLogin,
  customerSession,
  operatorSession,
  addSession,
  revokeSession,
  allowAttempt,
} from "../lib/customer-auth";
import { handle } from "../lib/routes";
import { seed } from "../lib/pharma";
import { deliver } from "../lib/reminders";
import { PGlite } from "@electric-sql/pglite";
import { it, expect } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { pg } from "../production/sql";
import {
  change,
  workspace,
  publicPage,
  type Db,
  type Query,
} from "../lib/service";
it("migrates PostgreSQL, publishes via adapter and enforces row-level security on roles", async () => {
  const p = new PGlite();
  try {
    await p.exec(
      "CREATE ROLE anon;CREATE ROLE authenticated;CREATE SCHEMA auth;CREATE FUNCTION auth.uid() RETURNS text LANGUAGE sql STABLE AS $$ SELECT current_setting('demo.uid') $$;GRANT USAGE ON SCHEMA auth TO authenticated;",
    );
    await p.exec(`CREATE ROLE pc_workspace_srv LOGIN NOINHERIT;
      CREATE SCHEMA storage;
      CREATE TABLE storage.objects (bucket_id text, name text);
      ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
      GRANT USAGE ON SCHEMA storage TO authenticated;
      GRANT SELECT,INSERT,DELETE ON storage.objects TO authenticated;`);
    const dir = "production/supabase/migrations";
    for (const file of readdirSync(dir)
      .filter((f) => f.endsWith(".sql"))
      .sort())
      await p.exec(
        "BEGIN;" + readFileSync(dir + "/" + file, "utf8") + "\nCOMMIT;",
      );
    await p.exec("SET search_path TO pharma, pg_catalog;");
    const db: Db = {
      async all<T>(q: Query) {
        const { sql, params } = pg(q);
        return (await p.query<T>(sql, params)).rows;
      },
      async batch(rows) {
        return p.transaction(async (tx) => {
          const out: number[] = [];
          for (const q of rows) {
            const { sql, params } = pg(q);
            out.push((await tx.query(sql, params)).affectedRows || 0);
          }
          return out;
        });
      },
    };
    const a = {
      id: "qa",
      name: "Pharmacy",
      email: "qa@example.test",
      admin: true,
    };
    const fixture = seed();
    await db.batch([
      [
        "INSERT INTO workspaces VALUES(?,?,1,?)",
        a.id,
        JSON.stringify(fixture),
        "test",
      ],
    ]);
    await p.exec("SET ROLE pc_workspace_srv");
    const creds = { username: "Test_Account", password: "fixture alpha 123" },
      ip = "local";
    const created = await customerLogin(db, "register", creds, ip);
    if (!("token" in created) || !created.recovery)
      throw Error("Missing recovery");
    const member = await customerSession(db, created.token);
    if (!member) throw Error("No customer session");
    expect(member).toMatchObject({ admin: false, email: "@test_account" });
    expect((await workspace(db, member)).stores).toHaveLength(0);
    expect(await operatorSession(db, created.token, member.id)).toBe(false);
    await db.batch([addSession("dummy-operator", a.id, "operator", 900)]);
    expect(await operatorSession(db, "dummy-operator", a.id)).toBe(true);
    expect(await operatorSession(db, "dummy-operator", member.id)).toBe(false);
    await db.batch([revokeSession("dummy-operator")]);
    expect(await operatorSession(db, "dummy-operator", a.id)).toBe(false);
    expect(
      await customerLogin(
        db,
        "register",
        { ...creds, username: "test_account" },
        ip,
      ),
    ).toEqual({ error: "taken" });
    expect(
      await customerLogin(
        db,
        "login",
        { ...creds, password: "wrong example password" },
        ip,
      ),
    ).toEqual({ error: "invalid" });
    const second = await customerLogin(db, "login", creds, ip);
    if (!("token" in second)) throw Error("Missing login");
    const reset = {
      ...creds,
      password: "fixture beta 456",
      recovery: created.recovery,
    };
    expect(
      await customerLogin(db, "reset", { ...reset, recovery: "invalid" }, ip),
    ).toEqual({ error: "invalid" });
    expect(await customerSession(db, created.token)).toEqual(member);
    const fresh = await customerLogin(db, "reset", reset, ip);
    if (!("token" in fresh)) throw Error("No new session");
    expect(fresh.recovery).not.toEqual(created.recovery);
    expect(await customerSession(db, second.token)).toBeNull();
    expect(await customerSession(db, created.token)).toBeNull();
    expect(await customerLogin(db, "reset", reset, ip)).toEqual({
      error: "invalid",
    });
    expect(await customerSession(db, fresh.token)).toEqual(member);
    await db.batch([revokeSession(fresh.token)]);
    expect(await customerSession(db, fresh.token)).toBeNull();
    for (let i = 0; i < 11; i++)
      expect(await allowAttempt(db, "login", ip, "other")).toBe(i < 10);
    for (const actor of [member, a]) {
      const req = new Request("https://example.test/api/platform/action", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "create", value: {} }),
      });
      expect((await handle(req, db, actor)).status).toBe(403);
    }
    const s = (await workspace(db, a)).stores[0];
    await change(db, a, {
      store: s.id,
      rev: 1,
      action: "inventory",
      value: s.inventory.slice(0, 5),
    });
    await change(db, a, {
      store: s.id,
      rev: 2,
      action: "publish",
      value: true,
    });
    expect((await publicPage(db, s.slug))?.items).toHaveLength(5);
    await expect(
      change(db, member, {
        action: "approve",
        store: s.id,
        rev: 3,
        value: true,
      }),
    ).rejects.toThrow("Access denied");
    await change(db, a, {
      action: "members",
      store: s.id,
      rev: 3,
      value: [{ email: "@test_account", role: "Staff" }],
    });
    expect((await workspace(db, member)).stores[0].role).toBe("Staff");
    await change(db, a, { action: "members", store: s.id, rev: 4, value: [] });
    expect((await workspace(db, member)).stores).toHaveLength(0);
    await expect(p.exec("DELETE FROM pc_versions")).rejects.toThrow();
    await p.exec("RESET ROLE");
    const notice = {
      store: s.id,
      id: "test-id",
      text: "example",
      kind: "due",
      to: a.email,
    };
    let attempts = 0;
    const send = async () => {
      attempts++;
    };
    await expect(
      deliver(db, notice, async () => {
        throw Error("temporary");
      }),
    ).rejects.toThrow("temporary");
    expect(await deliver(db, notice, send)).toBe(true);
    expect(await deliver(db, notice, send)).toBe(false);
    expect(attempts).toBe(1);
    await p.exec(
      "INSERT INTO medicine_master(name,active) VALUES ('Example reference',true),('Draft reference',false)",
    );
    await p.exec("SET demo.uid TO 'qa';SET ROLE authenticated;");
    await expect(p.exec("SELECT * FROM pharma.pc_customers")).rejects.toThrow();
    await expect(
      p.exec("SELECT * FROM pharma.pc_login_sessions"),
    ).rejects.toThrow();
    expect(
      (await p.query("select * from compliance_checks")).rows.length,
    ).toBeGreaterThan(0);
    expect((await p.query("select name from medicine_master")).rows).toEqual([
      { name: "Example reference" },
    ]);
    expect(
      (await p.query("select * from stock_snapshot_items")).rows.length,
    ).toBe(17);
    expect((await p.query("select * from notifications")).rows).toHaveLength(1);
    expect((await p.query("SELECT * FROM pc_inventory")).rows).toHaveLength(5);
    await p.exec("SET demo.uid TO 'other';");
    for (const t of [
      "pc_inventory",
      "pc_pharmacies",
      "pc_versions",
      "pc_audit",
      "pc_members",
      "pc_documents",
      "pc_accounts",
      "stock_snapshot_items",
      "compliance_checks",
      "pharmacies",
      "notifications",
      "domains",
      "inventory",
      "support_tickets",
    ])
      expect((await p.query("SELECT * FROM " + t)).rows).toHaveLength(0);
    await expect(p.exec("DELETE FROM pc_inventory")).rejects.toThrow();
    await p.exec("RESET ROLE;");
    const owner = "11111111-1111-4111-8111-111111111111";
    const store = "22222222-2222-4222-8222-222222222222";
    const path = owner + "/" + store + "/33333333-3333-4333-8333-333333333333";
    await p.query(
      "INSERT INTO pc_pharmacies(id,owner,slug,data,rev,stamp,active) values($1,$2,'trial','{}',1,'test',1)",
      [store, owner],
    );
    await p.exec(`SET demo.uid TO '${owner}'; SET ROLE authenticated;`);
    await p.query(
      "INSERT INTO storage.objects VALUES('pharmacy-licences',$1)",
      [path],
    );
    await expect(
      p.query("INSERT INTO storage.objects VALUES('elsewhere',$1)", [path]),
    ).rejects.toThrow();
    expect((await p.query("SELECT * FROM storage.objects")).rows).toHaveLength(
      1,
    );
    await p.exec("SET demo.uid TO 'other'");
    expect((await p.query("SELECT * FROM storage.objects")).rows).toHaveLength(
      0,
    );
    expect((await p.query("DELETE FROM storage.objects")).affectedRows).toBe(0);
    await expect(
      p.query("INSERT INTO storage.objects VALUES('pharmacy-licences',$1)", [
        path,
      ]),
    ).rejects.toThrow();
    await p.exec("RESET ROLE; SET ROLE anon;");
    await expect(p.exec("SELECT * FROM pharma.pc_customers")).rejects.toThrow();
    await expect(
      p.exec("SELECT * FROM pharma.pc_login_sessions"),
    ).rejects.toThrow();
    await expect(p.exec("SELECT * FROM pharma.pc_versions")).rejects.toThrow();
  } finally {
    await p.close();
  }
}, 20000);

it("binds pre-serialized stock as text before the driver converts it to JSONB", () => {
  const { sql, params } = pg([
    "INSERT INTO pc_inventory(store,id,data) SELECT ?,json_extract(value,'$.id'),value FROM json_each(?)",
    "tenant",
    '[{"id":"x"}]',
  ]);
  expect(sql).toContain("jsonb_array_elements($2::text::jsonb)");
  expect(JSON.parse(String(params[1]))).toEqual([{ id: "x" }]);
});
