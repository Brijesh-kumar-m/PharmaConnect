"use client";
import { useState, useMemo, useEffect } from "react";
import {
  csvColumns,
  formatDate,
  type Store,
  type Medicine,
} from "../lib/pharma";

import { readFile, preview, mapping, templateData } from "../lib/imports";

type Commit = (
  action: string,
  value: unknown,
  message?: string,
  target?: { id: string; rev: number },
) => Promise<boolean>;
export function Importer({
  existing,
  apply,
  busy,
}: {
  existing: Medicine[];
  apply: (items: Medicine[]) => void;
  busy: boolean;
}) {
  const [rows, load] = useState<string[][]>([]),
    [map, set] = useState<number[]>([]),
    [error, fail] = useState(""),
    [replace, toggle] = useState(false),
    [reading, read] = useState(false);
  const { items, errors } = useMemo(
    () => preview(rows, map, replace ? [] : existing),
    [rows, map, existing, replace],
  );
  return (
    <>
      <p>
        Import the first worksheet or a CSV. Map name and quantity, then review
        changes.
      </p>
      <button
        className="btn outline"
        onClick={async () => {
          try {
            const write = (await import("write-excel-file")).default;
            await write(templateData(), { fileName: "pharmacy-stock.xlsx" });
          } catch {
            fail("Template download failed.");
          }
        }}
      >
        Download Excel template
      </button>
      <label className="upload-box">
        Excel (.xlsx) or CSV · 1 MB maximum
        <input
          disabled={reading}
          type="file"
          accept=".xlsx,.csv"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            fail("");
            load([]);
            read(true);
            try {
              const data = await readFile(f);
              if (!data[0] || data[0].length > 100)
                throw Error("Use 1–100 columns.");
              set(mapping(data[0]));
              load(data);
            } catch (e) {
              fail((e as Error).message);
            } finally {
              read(false);
            }
          }}
        />
      </label>
      {error && <p className="error">{error}</p>}
      {!!rows.length && (
        <>
          <details open={!!errors.length}>
            <summary>Column mapping</summary>
            <div className="form-grid">
              {csvColumns.map((k, i) => (
                <label key={k} className="field">
                  {k}
                  <select
                    value={map[i]}
                    onChange={(e) =>
                      set(map.map((v, j) => (i === j ? +e.target.value : v)))
                    }
                  >
                    <option value={-1}>Ignore</option>
                    {rows[0].map((h, j) => (
                      <option key={j} value={j}>
                        {h || "Column " + (j + 1)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </details>
          <label className="check confirm">
            <input
              type="checkbox"
              checked={replace}
              onChange={(e) => toggle(e.target.checked)}
            />
            Replace all {existing.length} draft items
          </label>
          <div className="import-preview">
            {items.slice(0, 5).map((m) => (
              <div key={m.id}>
                {m.name} {m.strength} · {m.quantity} units
              </div>
            ))}
          </div>
          {errors.slice(0, 10).map((e, i) => (
            <p className="error" key={i}>
              {e}
            </p>
          ))}
          <button
            className="btn primary"
            disabled={busy || !!errors.length || !items.length}
            onClick={() => apply(replace ? items : [...existing, ...items])}
          >
            {replace ? "Replace with " : "Append "}
            {items.length} {items.length === 1 ? "item" : "items"}
          </button>
        </>
      )}
    </>
  );
}
export const fileLink = (name: string, url: string) => {
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
};
export async function api(path: string, body?: unknown) {
  const r = await fetch("/api/" + path, {
    cache: "no-store",
    ...(body
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : {}),
  });
  if (r.status === 401 && !body) return null;
  const d: any = await r.json();
  if (!r.ok) throw Error(d.error || "Save failed");
  return d;
}
export function Extras({
  s,
  commit,
  mode,
}: {
  s: Store;
  commit: Commit;
  mode: string;
}) {
  const [error, fail] = useState(""),
    [log, setLog] = useState<any[]>([]),
    [versions, setVersions] = useState<any[]>([]);
  const load = async () => {
    if (mode === "local") return;
    try {
      if (s.role === "Owner") {
        setLog((await api("audit/" + s.id)).result);
        setVersions((await api("versions/" + s.id)).result);
      }
    } catch {
      fail("Unable to load records");
    }
  };
  useEffect(() => {
    load();
  }, [s.id, s.revision]);
  if (mode === "local")
    return (
      <p>
        Staff invitations, support messages and private records are disabled in
        this demo.
      </p>
    );
  return (
    <div className="extra">
      {error && <p className="error">{error}</p>}
      {s.role === "Owner" && (
        <>
          <section className="panel">
            <h2>Staff access</h2>
            <p>
              Enter an existing @username or verified email. Staff can update inventory.
              Publishers can also publish. Viewers can read draft stock and
              profiles.
            </p>
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                commit("members", [...s.members, Object.fromEntries(f)]);
              }}
            >
              <input
                required
                name="email"
                type="text"
                placeholder="@username or email"
              />
              <select name="role" aria-label="Staff role">
                <option>Viewer</option>
                <option>Staff</option>
                <option>Publisher</option>
              </select>
              <button className="btn primary">Grant access</button>
            </form>
            {s.members.map((m) => (
              <div className="setting-row" key={m.email}>
                {m.email} · {m.role}
                <button
                  className="btn outline"
                  onClick={() =>
                    commit(
                      "members",
                      s.members.filter((x) => x.email !== m.email),
                    )
                  }
                >
                  Revoke
                </button>
              </div>
            ))}
          </section>
          <section className="panel">
            <h2>Support tickets</h2>
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                commit("support", new FormData(f).get("text")).then(
                  (ok) => ok && f.reset(),
                );
              }}
            >
              <input
                required
                minLength={4}
                maxLength={700}
                name="text"
                placeholder="Describe your issue. No patient data."
              />
              <button className="btn primary">Open ticket</button>
            </form>
            {s.tickets.map((t) => (
              <p key={t.id}>
                {t.closed ? "Resolved" : "Open"} · {t.text}
                {t.reply && (
                  <>
                    <br />
                    <b>Support reply</b> · {t.reply}
                  </>
                )}
              </p>
            ))}
          </section>
          <section className="panel">
            <h2>Stock archives and activity</h2>
            {versions.map((v) => (
              <button
                className="btn outline"
                key={v.id}
                onClick={async () => {
                  const r = await api("versions/" + s.id + "/" + v.id);
                  fileLink(
                    "stock-" + v.id + ".json",
                    "data:application/json;charset=utf-8," +
                      encodeURIComponent(r.result),
                  );
                }}
              >
                Snapshot · {formatDate(v.published)}
              </button>
            ))}
            {log.slice(0, 12).map((a, i) => (
              <p key={i}>
                {formatDate(a.created)} · {a.event}
              </p>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
