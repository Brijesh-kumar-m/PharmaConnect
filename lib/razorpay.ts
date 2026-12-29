import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { personalMode } from "./access";
import type { Store } from "./pharma";

export type TestOrder = NonNullable<Store["checkout"]>;
export const orderId = z.string().regex(/^order_[A-Za-z0-9]{1,64}$/);
export const paymentId = z.string().regex(/^pay_[A-Za-z0-9]{1,64}$/);
const paymentSchema = z.object({
  id: paymentId,
  order_id: orderId,
  amount: z.number().int(),
  currency: z.string(),
  status: z.string(),
  captured: z.boolean(),
  amount_refunded: z.number().int().optional(),
});
type Payment = z.infer<typeof paymentSchema>;

export class GatewayError extends Error {
  constructor(
    message: string,
    public status = 502,
  ) {
    super(message);
  }
}
function settings() {
  const key = process.env.RAZORPAY_KEY_ID?.trim();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  const hook = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  // This deployment is personal-only. A live key must never enable billing.
  if (
    !personalMode() ||
    process.env.DEMO_ONLY !== "false" ||
    !key ||
    !/^rzp_test_[A-Za-z0-9]+$/.test(key) ||
    !secret
  )
    return null;
  return { key, secret, hook: hook && hook !== secret ? hook : undefined };
}
export function paymentSetup() {
  const config = settings();
  return { test: Boolean(config), webhook: Boolean(config?.hook) };
}
function config() {
  const c = settings();
  if (!c)
    throw new GatewayError("Razorpay test checkout is not configured.", 503);
  return c;
}
export function checkoutInfo(order: TestOrder) {
  return {
    orderId: order.orderId,
    key: config().key,
    plan: order.plan,
    amount: order.amount,
    currency: "INR",
  };
}
function validSignature(
  raw: string | Buffer,
  signature: string | null,
  secret: string,
) {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
export function checkSignature(
  order: TestOrder,
  payment: string,
  signature: string,
) {
  if (
    !validSignature(order.orderId + "|" + payment, signature, config().secret)
  )
    throw new GatewayError("Payment signature could not be verified.", 400);
}
export function webhookPayment(raw: Buffer, signature: string | null) {
  const key = config().hook;
  if (!key) throw new GatewayError("Webhook disabled.", 503);
  if (!validSignature(raw, signature, key))
    throw new GatewayError("Invalid webhook signature.", 400);
  let input;
  try {
    input = JSON.parse(raw.toString("utf8"));
  } catch {
    throw new GatewayError("Invalid webhook.", 400);
  }
  const { event } = z.object({ event: z.string() }).parse(input);
  if (!["payment.captured", "order.paid"].includes(event)) return null;
  return z
    .object({
      payload: z.object({
        payment: z.object({
          entity: z.object({ id: paymentId, order_id: orderId }),
        }),
      }),
    })
    .parse(input).payload.payment.entity;
}
async function razorpay(path: string, body?: object): Promise<unknown> {
  const { key, secret } = config();
  try {
    const res = await fetch("https://api.razorpay.com/v1/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        authorization:
          "Basic " + Buffer.from(key + ":" + secret).toString("base64"),
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(8500),
      cache: "no-store",
    });
    if (res.ok) return await res.json();
    if (res.status === 401)
      throw new GatewayError(
        "Razorpay rejected the test keys. Save both values from the same Test Mode pair in Vercel and redeploy.",
        503,
      );
    if (res.status === 403)
      throw new GatewayError(
        "Razorpay denied access. Check the account permissions and API restrictions.",
        503,
      );
    if (!body && path.startsWith("orders?"))
      throw new GatewayError(
        "Could not verify the test connection. Try again later.",
      );
  } catch (err) {
    if (err instanceof GatewayError) throw err;
  }
  throw new GatewayError(
    "Razorpay could not confirm the request. Check payment status before retrying.",
  );
}
export async function checkConnection() {
  // Filter on a fresh receipt so the check neither creates an order nor lists merchant activity.
  const data = await razorpay(
    "orders?count=1&receipt=pc_" + randomUUID().replaceAll("-", ""),
  );
  if (
    !z
      .object({ entity: z.literal("collection"), items: z.array(z.unknown()) })
      .safeParse(data).success
  )
    throw new GatewayError("Unexpected response from Razorpay.");
  return { connected: true };
}
export async function createOrder(amount: number) {
  const receipt = "pc_" + randomUUID().replaceAll("-", "");
  const result = z
    .object({
      id: orderId,
      amount: z.literal(amount),
      currency: z.literal("INR"),
      status: z.literal("created"),
      receipt: z.literal(receipt),
    })
    .safeParse(
      await razorpay("orders", {
        amount,
        currency: "INR",
        receipt,
        partial_payment: false,
      }),
    );
  if (!result.success)
    throw new GatewayError("Razorpay returned an unexpected order.");
  return result.data.id;
}
function validatePayment(p: Payment, order: TestOrder) {
  if (
    p.order_id !== order.orderId ||
    p.amount !== order.amount ||
    p.currency !== "INR" ||
    (p.amount_refunded ?? 0) !== 0 ||
    p.status === "refunded"
  )
    throw new GatewayError(
      "This payment does not match the order or has been refunded.",
      409,
    );
  if (p.status === "captured" && p.captured) return "captured";
  if (p.status === "failed") return "failed";
  return "pending";
}
export async function fetchPayment(order: TestOrder, id: string) {
  const result = paymentSchema.safeParse(
    await razorpay("payments/" + paymentId.parse(id)),
  );
  if (!result.success || result.data.id !== id)
    throw new GatewayError("Payment details could not be confirmed.");
  return { state: validatePayment(result.data, order), id };
}
export async function checkOrder(order: TestOrder) {
  const result = z
    .object({ items: z.array(paymentSchema) })
    .safeParse(
      await razorpay("orders/" + orderId.parse(order.orderId) + "/payments"),
    );
  if (!result.success)
    throw new GatewayError("Order details could not be confirmed.");
  let state: "pending" | "unpaid" = "unpaid";
  for (const p of result.data.items) {
    const status = validatePayment(p, order);
    if (status === "captured") return { state: status, id: p.id };
    if (status === "pending") state = "pending";
  }
  return { state, id: "" };
}
