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
    await p.exec("RESET ROLE; SET ROLE anon;");
    await expect(p.exec("SELECT * FROM pharma.pc_versions")).rejects.toThrow();
  } finally {
    await p.close();
  }
});
