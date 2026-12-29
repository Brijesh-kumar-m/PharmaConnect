"use client";

import { useState } from "react";
import { CreditCard, RefreshCw } from "lucide-react";
import { api } from "./extras";
import type { Store } from "../lib/pharma";
import { activePlan, plans, rates, type Plan } from "../lib/designs";

type Success = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type CheckoutConstructor = new (opts: {
  key: string;
  amount: number;
  currency: string;
  order_id: string;
  name: string;
  description: string;
  theme: { color: string };
  handler: (result: Success) => void;
  modal: { ondismiss: () => void };
}) => { open: () => void };
type Browser = Window & { Razorpay?: CheckoutConstructor };
let sdk: Promise<CheckoutConstructor> | undefined;
function loadCheckout() {
  const w = window as Browser;
  if (w.Razorpay) return Promise.resolve(w.Razorpay);
  if (!sdk)
    sdk = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      const failed = () => {
        clearTimeout(timeout);
        script.remove();
        sdk = undefined;
        reject(
          Error(
            "Checkout could not load. Check your connection and try again.",
          ),
        );
      };
      const timeout = setTimeout(failed, 15000);
      script.onload = () => {
        clearTimeout(timeout);
        if (w.Razorpay) resolve(w.Razorpay);
        else failed();
      };
      script.onerror = failed;
      document.head.appendChild(script);
    });
  return sdk;
}
export default function TestCheckout({
  s,
  hi,
  ready,
  busy,
  wait,
  refresh,
}: {
  s: Store;
  hi: boolean;
  ready: boolean;
  busy: boolean;
  wait: (value: boolean) => void;
  refresh: () => Promise<void>;
}) {
  const t = (en: string, h: string) => (hi ? h : en);
  const [choice, pick] = useState<Plan>(
    activePlan(s) === "Hospital" ? "Hospital" : "Professional",
  );
  const [message, notify] = useState(""),
    [error, fail] = useState("");
  const pending = s.checkout;
  const plan = pending?.plan || choice;
  const amount = pending ? pending.amount / 100 : rates[plan];
  const label = t("Razorpay test checkout", "Razorpay टेस्ट भुगतान");
  function start() {
    wait(true);
    notify("");
    fail("");
  }
  async function sync(
    action: "verify" | "status" | "cancel",
    orderId: string,
    result?: Success,
  ) {
    start();
    try {
      const response = await api("payments/" + action, {
        store: s.id,
        orderId,
        ...(result
          ? {
              paymentId: result.razorpay_payment_id,
              signature: result.razorpay_signature,
            }
          : {}),
      });
      await refresh();
      if (response.state === "captured")
        notify(
          t(
            "Test payment verified. Plan updated. No money was charged.",
            "टेस्ट भुगतान सत्यापित हुआ। प्लान अपडेट हुआ। कोई पैसा नहीं कटा।",
          ),
        );
      else if (response.state === "cancelled")
        notify(
          t(
            "Unpaid test order closed.",
            "बिना भुगतान वाला टेस्ट ऑर्डर बंद हुआ।",
          ),
        );
      else if (response.state === "pending")
        notify(
          t(
            "Waiting for capture. Check status again before retrying.",
            "भुगतान की पुष्टि बाकी है। दोबारा प्रयास से पहले स्थिति जाँचें।",
          ),
        );
      else
        notify(
          t(
            "No captured payment yet. Resume checkout or cancel this test order.",
            "अभी भुगतान नहीं मिला। फिर प्रयास करें या टेस्ट ऑर्डर रद्द करें।",
          ),
        );
    } catch (e) {
      fail(e instanceof Error ? e.message : "Check payment status again.");
      await refresh().catch(() => {});
    } finally {
      wait(false);
    }
  }
  async function pay() {
    if (busy) return;
    if (
      plan !== activePlan(s) &&
      !confirm(
        t(
          "A successful test switches this pharmacy to " +
            plan +
            " immediately. Continue?",
          "सफल टेस्ट के बाद यह फ़ार्मेसी तुरंत " +
            plan +
            " पर आ जाएगी। जारी रखें?",
        ),
      )
    )
      return;
    start();
    try {
      const Checkout = await loadCheckout();
      const order = await api("payments/order", {
        store: s.id,
        rev: s.revision,
        plan,
      });
      await refresh();
      let processing = false;
      const checkout = new Checkout({
        key: order.key,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: "PharmaConnect",
        description: plan + " · Test mode",
        theme: { color: "#08735e" },
        handler: (result) => {
          if (processing) return;
          processing = true;
          if (result.razorpay_order_id !== order.orderId) {
            wait(false);
            fail("Order mismatch. Check payment status.");
            return;
          }
          void sync("verify", order.orderId, result);
        },
        modal: {
          ondismiss: () => {
            if (!processing) {
              wait(false);
              notify(
                t(
                  "Checkout closed. Check status if you already paid.",
                  "चेकआउट बंद हुआ। भुगतान किया है तो स्थिति जाँचें।",
                ),
              );
            }
          },
        },
      });
      checkout.open();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Could not start checkout.");
      await refresh().catch(() => {});
      wait(false);
    }
  }
  return (
    <section className="panel pc-checkout" aria-label={label}>
      <h2>
        <CreditCard size={20} /> {label}{" "}
        <span>{t("Test mode", "टेस्ट मोड")}</span>
      </h2>
      <p>
        {t(
          "One-time simulation. Only use Razorpay test details. No real money is charged. Basic is the default plan. Professional and Hospital last 30 days.",
          "एक बार का टेस्ट है। केवल Razorpay के टेस्ट विवरण इस्तेमाल करें। असली पैसा नहीं कटेगा। Basic डिफ़ॉल्ट है। Professional और Hospital 30 दिन के हैं।",
        )}
      </p>
      {!ready ? (
        <p>
          {t(
            "Test keys are required. Add them in Vercel and redeploy to start checkout.",
            "टेस्ट भुगतान शुरू करने के लिए Vercel में टेस्ट कीज़ जोड़कर फिर deploy करें।",
          )}
        </p>
      ) : s.requested ? (
        <p>
          {t(
            "Cancel the pending plan request or wait for review before starting checkout.",
            "पहले प्लान अनुरोध रद्द करें या समीक्षा की प्रतीक्षा करें।",
          )}
        </p>
      ) : (
        <>
          {pending && (
            <p>
              {t("Open order", "लंबित ऑर्डर")} · {pending.orderId}
            </p>
          )}
          <div className="actions">
            <select
              aria-label={t("Test payment plan", "टेस्ट भुगतान प्लान")}
              disabled={busy || !!pending}
              value={plan}
              onChange={(e) => {
                pick(e.target.value as Plan);
                notify("");
                fail("");
              }}
            >
              {plans
                .filter(
                  (p) => p !== "Hospital" || s.profile.type === "Hospital",
                )
                .map((p) => (
                  <option key={p} value={p}>
                    {p} · ₹{rates[p]}
                  </option>
                ))}
            </select>
            <button
              type="button"
              className="btn primary"
              disabled={busy || s.status !== "Active"}
              onClick={pay}
            >
              {pending
                ? t("Resume test", "टेस्ट जारी रखें")
                : t("Test payment", "टेस्ट भुगतान")}{" "}
              · ₹{amount}
            </button>
            {pending && (
              <>
                <button
                  type="button"
                  className="btn outline"
                  disabled={busy}
                  onClick={() => sync("status", pending.orderId)}
                >
                  <RefreshCw size={16} />
                  {t("Check status", "स्थिति जाँचें")}
                </button>
                <button
                  type="button"
                  className="btn outline"
                  disabled={busy}
                  onClick={() => sync("cancel", pending.orderId)}
                >
                  {t("Cancel unpaid order", "बिना भुगतान का ऑर्डर रद्द करें")}
                </button>
              </>
            )}
          </div>
          {s.status === "Paused" && (
            <p>
              {t(
                "Checkout is paused for this pharmacy.",
                "इस फ़ार्मेसी के लिए भुगतान रुका हुआ है।",
              )}
            </p>
          )}
        </>
      )}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
