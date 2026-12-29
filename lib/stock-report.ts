import { ist, type Medicine } from "./pharma";

// Keep batches separate on the expiry list, but count comparable units together for purchasing.
export function stockReport(items: Medicine[], threshold = 10, today = ist()) {
  const month = today.slice(0, 7);
  const end = new Date(month + "-01T00:00:00Z");
  end.setUTCMonth(end.getUTCMonth() + 2);
  const through = end.toISOString().slice(0, 7);
  const totals = new Map<string, { medicine: string; available: number }>();
  const batches = [];
  for (const m of items) {
    const identity = [
      m.name,
      m.strength,
      m.form,
      m.brand,
      m.generic,
      m.manufacturer,
    ];
    const key = JSON.stringify(identity).toLowerCase();
    const entry = totals.get(key) ?? {
      medicine: identity.filter(Boolean).join(" · "),
      available: 0,
    };
    if (!m.expiry || m.expiry >= month) entry.available += m.quantity;
    totals.set(key, entry);
    if (m.quantity && m.expiry && m.expiry <= through)
      batches.push({
        medicine: entry.medicine,
        batch: m.batch,
        expiry: m.expiry,
        quantity: m.quantity,
        expired: m.expiry < month,
      });
  }
  return {
    threshold,
    through,
    low: [...totals.values()]
      .filter((m) => m.available <= threshold)
      .sort((a, b) => a.available - b.available),
    batches: batches.sort((a, b) => a.expiry.localeCompare(b.expiry)),
  };
}
export type Report = ReturnType<typeof stockReport>;
export function reportCSV(report: Report) {
  return [
    ["Review", "Medicine", "Available units", "Batch", "Expiry", "Batch units"],
    ...report.low.map((m) => [
      m.available ? "Low stock" : "Out of stock",
      m.medicine,
      m.available,
      "",
      "",
      "",
    ]),
    ...report.batches.map((m) => [
      m.expired ? "Expired" : "Expiring",
      m.medicine,
      "",
      m.batch,
      m.expiry,
      m.quantity,
    ]),
  ]
    .map((row) =>
      row
        .map((field) => {
          let value = String(field);
          if (/^[\s]*[=+@\-\t\r]/.test(value)) value = "'" + value;
          return '"' + value.replaceAll('"', '""') + '"';
        })
        .join(","),
    )
    .join("\r\n");
}
