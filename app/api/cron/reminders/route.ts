import { database, configured } from "../../../../lib/platform";
import { runReminders } from "../../../../lib/reminders";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const { CRON_SECRET, RESEND_API_KEY, REMINDER_FROM, ENABLE_REMINDERS } =
    process.env;
  if (!configured || ENABLE_REMINDERS !== "true")
    return new Response(null, { status: 204 });
  if (
    !CRON_SECRET ||
    req.headers.get("authorization") !== "Bearer " + CRON_SECRET
  )
    return new Response(null, { status: 401 });
  if (!RESEND_API_KEY || !REMINDER_FROM)
    return new Response(null, { status: 503 });
  const stats = await runReminders(database(), async (n) => {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + RESEND_API_KEY,
        "Content-Type": "application/json",
        "Idempotency-Key": n.id,
      },
      body: JSON.stringify({
        from: REMINDER_FROM,
        to: [n.to],
        subject: "PharmaConnect review reminder",
        text: n.text,
      }),
    });
    if (!response.ok) throw Error("Reminder failed");
  });
  return Response.json(stats, {
    status: stats.failed ? 503 : 200,
    headers: { "cache-control": "no-store" },
  });
}
