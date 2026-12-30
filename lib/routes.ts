import { GatewayError, paymentSetup } from "./razorpay";
import {
  type Actor,
  type Db,
  workspace,
  change,
  publicPage,
  readExtra,
  Failure,
  billing,
  paymentHook,
  platformActions,
} from "./service";
import { routes, resource } from "./resources";
import { appOrigin } from "./origin";
import { seed, project } from "./pharma";
import { ZodError } from "zod";
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
export async function handle(req: Request, db: Db, u: Actor | null) {
  try {
    const url = new URL(req.url),
      path = url.pathname.split("/").slice(2);
    if (
      req.method === "GET" &&
      path[0] === "public" &&
      path[1] &&
      path[2] === "stock" &&
      path.length === 3
    ) {
      const page =
        path[1] === "sample-pharmacy"
          ? project(seed().stores[0].published!)
          : await publicPage(db, path[1]);
      return page ? json(page) : json({ error: "Unavailable" }, 404);
    }
    if (req.method === "POST" && url.pathname === "/api/payments/webhook") {
      if (
        !req.headers
          .get("content-type")
          ?.toLowerCase()
          .startsWith("application/json")
      )
        return json({ error: "JSON required" }, 415);
      if (Number(req.headers.get("content-length") || 0) > 256000)
        return json({ error: "Too large" }, 413);
      const raw = Buffer.from(await req.arrayBuffer());
      if (raw.length > 256000) return json({ error: "Too large" }, 413);
      return json(
        await paymentHook(db, raw, req.headers.get("x-razorpay-signature")),
      );
    }
    if (!u) return json({ error: "Sign in required" }, 401);
    const management =
      req.method === "POST" && url.pathname === "/api/platform/action";
    const rest = routes.has(path[0]);
    const payment =
      path.length === 2 &&
      path[0] === "payments" &&
      ["order", "verify", "status", "cancel", "connection"].includes(path[1]);
    if (path[0] === "payments" && (!payment || req.method !== "POST"))
      return json({ error: "Unavailable" }, 404);
    if (rest && req.method === "GET")
      return json(await resource(db, u, req, path, null));
    if (
      management ||
      (payment && req.method === "POST") ||
      (req.method === "POST" && path.length === 1 && path[0] === "workspace") ||
      (rest && ["POST", "PATCH", "DELETE"].includes(req.method))
    ) {
      const origin = req.headers.get("origin");
      if (
        (origin && origin !== appOrigin(req)) ||
        req.headers.get("sec-fetch-site") === "cross-site"
      )
        return json({ error: "Invalid origin" }, 403);
      if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
        return json({ error: "JSON required" }, 415);
      if (Number(req.headers.get("content-length") || 0) > 2000000)
        return json({ error: "Too large" }, 413);
      const text = await req.text();
      if (Buffer.byteLength(text) > 2000000)
        return json({ error: "Too large" }, 413);
      const minute = Math.floor(Date.now() / 60000);
      const [row] = await db.all<{ hits: number }>([
        "INSERT INTO pc_limits(id,hits,minute) VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET hits=CASE WHEN pc_limits.minute=excluded.minute THEN pc_limits.hits+1 ELSE 1 END,minute=excluded.minute RETURNING hits",
        u.id,
        minute,
      ]);
      if (row.hits > 50) return json({ error: "Try again in a minute" }, 429);
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        return json({ error: "Invalid JSON" }, 400);
      }
      if (management) {
        if (!u.admin || !platformActions.includes(data?.action))
          return json({ error: "Access denied" }, 403);
        await change(db, u, data);
        return json({ ok: true });
      }
      if (payment) return json(await billing(db, u, path[1], data));
      if (rest) return json(await resource(db, u, req, path, data));
      await change(db, u, data);
    } else if (req.method !== "GET")
      return json({ error: "Method not allowed" }, 405);
    if (path[0] === "workspace")
      return json({
        workspace: await workspace(db, u),
        user: u.name,
        admin: u.admin,
        razorpay: u.admin || u.tester ? paymentSetup() : undefined,
      });
    const result = await readExtra(db, u, path);
    return result === undefined
      ? json({ error: "Not found" }, 404)
      : json({ result });
  } catch (e) {
    if (e instanceof Failure || e instanceof GatewayError)
      return json({ error: e.message }, e.status);
    if (e instanceof ZodError)
      return json(
        {
          error:
            "Check " +
            e.issues[0].path.join(" • ") +
            " — " +
            e.issues[0].message,
        },
        400,
      );
    return json({ error: "Database unavailable. Please reload." }, 503);
  }
}
