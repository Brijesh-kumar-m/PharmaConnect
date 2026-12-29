import { Check, Minus } from "lucide-react";
import { designList, designs, subscriptionDays } from "../lib/designs";
export const rates = { Basic: 199, Professional: 399 };
export default function PlanComparison({ hi = false }: { hi?: boolean }) {
  const t = (en: string, h: string) => (hi ? h : en);
  const templates = designList("Retail"),
    basic = templates.filter((id) => !designs[id][2]).length;
  const features = [
    [
      t("Designs per pharmacy type", "हर प्रकार के लिए डिज़ाइन"),
      String(basic),
      templates.length +
        " " +
        t("including", "में से") +
        " " +
        (templates.length - basic) +
        " " +
        t("premium", "प्रीमियम"),
    ],
    [
      t(
        "Hindi & English, QR code and directions",
        "हिंदी और अंग्रेज़ी, QR कोड और रास्ता",
      ),
      true,
      true,
    ],
    [
      t(
        "Stock search, filters and contact details",
        "स्टॉक खोज, फ़िल्टर और संपर्क",
      ),
      true,
      true,
    ],
    [
      t(
        "Stock import, export and publication history",
        "स्टॉक इम्पोर्ट, एक्सपोर्ट और प्रकाशन रिकॉर्ड",
      ),
      true,
      true,
    ],
    [
      t("Public notice in two languages", "दो भाषाओं में सार्वजनिक सूचना"),
      false,
      true,
    ],
    [
      t("Service locations with separate hours", "अलग समय और पते वाले काउंटर"),
      false,
      t("Up to 4", "अधिकतम 4"),
    ],
    [
      t(
        "Low stock across batches, custom threshold",
        "सभी बैच का कुल स्टॉक और अपनी न्यूनतम सीमा",
      ),
      false,
      true,
    ],
    [
      t(
        "Three-month expiry watch and review CSV",
        "तीन महीने की एक्सपायरी सूची और CSV",
      ),
      false,
      true,
    ],
  ] as const;
  return (
    <section className="pc-compare" id="plans" lang={hi ? "hi" : "en"}>
      <div className="pc-cost-heading">
        <div>
          <small>{t("PROPOSED PRICING", "प्रस्तावित कीमतें")}</small>
          <h2>{t("Compare plans", "प्लान की तुलना करें")}</h2>
        </div>
        <strong>
          {t("₹0 during personal testing", "निजी परीक्षण में ₹0")}
        </strong>
      </div>
      <p>
        {t(
          "Proposed rates per pharmacy for " +
            subscriptionDays +
            " days. No payment or automatic renewal. Professional requires approval.",
          "हर फ़ार्मेसी के लिए 30 दिन की प्रस्तावित कीमत। भुगतान या ऑटो रिन्यूअल नहीं होगा। Professional के लिए मंज़ूरी चाहिए।",
        )}
      </p>
      <div className="pc-cost-table">
        <table>
          <thead>
            <tr>
              <th scope="col">{t("What you get", "सुविधाएँ")}</th>
              {(["Basic", "Professional"] as const).map((plan) => (
                <th key={plan} scope="col">
                  {plan}
                  <b>₹{rates[plan]}</b>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {features.map(([feature, ...values]) => (
              <tr key={feature}>
                <th scope="row">{feature}</th>
                {values.map((v, i) => (
                  <td key={i}>
                    {typeof v === "string" ? (
                      v
                    ) : v ? (
                      <Check aria-label={t("Included", "उपलब्ध")} size={19} />
                    ) : (
                      <Minus
                        aria-label={t("Unavailable", "शामिल नहीं")}
                        size={17}
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        {t(
          "Professional works with every design. Publish holiday hours or guide visitors to the right counter, then check which items need replenishing before you place a supplier order.",
          "Professional के टूल हर डिज़ाइन में मिलते हैं। छुट्टी का समय बताएँ, सही काउंटर दिखाएँ और सप्लायर को ऑर्डर देने से पहले कम स्टॉक की सूची देखें।",
        )}
      </p>
    </section>
  );
}
