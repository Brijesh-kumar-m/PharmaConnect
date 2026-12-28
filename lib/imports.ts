import {
  csvColumns,
  parseCSV,
  emptyMedicine,
  uid,
  medicineSchema,
  duplicate,
  type Medicine,
} from "./pharma";
import { unzipSync } from "fflate";
export const templateData = () => [
  csvColumns.map((value) => ({ value })),
  [
    "Sample medicine",
    "Example",
    "Example",
    "Example",
    "500 mg",
    "Tablet",
    20,
    42,
    30,
    39,
    "2029-12",
    "A01",
  ].map((value) => ({ value })),
];
export function validateBook(bytes: Uint8Array) {
  let size = 0,
    count = 0;
  unzipSync(bytes, {
    filter: (f) => {
      size += f.originalSize;
      count++;
      if (size > 12e6 || count > 300)
        throw Error("Workbook too large after expansion");
      return false;
    },
  });
  if (!count) throw Error("Invalid workbook");
}
export async function readFile(f: File) {
  if (f.size > 1e6) throw Error("Maximum file size is 1 MB.");
  if (/\.csv$/i.test(f.name))
    return parseCSV((await f.text()).replace(/^\uFEFF/, ""));
  if (!/\.xlsx$/i.test(f.name)) throw Error("Choose an .xlsx or .csv file.");
  const bytes = await f.arrayBuffer();
  validateBook(new Uint8Array(bytes));
  const { default: read } = await import("read-excel-file");
  return normalize(await read(bytes));
}
export const normalize = (rows: unknown[][]) =>
  rows.map((row) =>
    row.map((v) =>
      v instanceof Date ? v.toISOString().slice(0, 7) : String(v ?? "").trim(),
    ),
  );
export const mapping = (head: string[]) =>
  csvColumns.map((k) =>
    head.findIndex((s) =>
      [
        k,
        ...((
          {
            quantity: ["qty", "stock", "stockquantity"],
            name: ["medicinename", "medicine", "productname"],
            form: ["dosageform"],
            batch: ["batchnumber", "batchno"],
            brand: ["brandname"],
            generic: ["genericname"],
            expiry: ["expirydate"],
          } as Record<string, string[]>
        )[k] || []),
      ].includes(s.toLowerCase().replace(/[^a-z]/g, "")),
    ),
  );
export function preview(rows: string[][], map: number[], existing: Medicine[]) {
  const errors: string[] = [],
    items: Medicine[] = [];
  if (
    rows.length < 2 ||
    rows.length > 3001 ||
    existing.length + rows.length - 1 > 3000
  )
    errors.push("Select 1–3,000 rows within the inventory limit.");
  if (map[0] < 0 || map[6] < 0)
    errors.push("Map name and quantity to continue.");
  const used = map.filter((n) => n >= 0);
  if (new Set(used).size !== used.length)
    errors.push("Map each column only once.");
  if (!errors.length)
    rows.slice(1).forEach((row, i) => {
      const fields: Record<string, unknown> = { ...emptyMedicine, id: uid() };
      csvColumns.forEach((k, j) => {
        if (map[j] < 0) return;
        const val = row[map[j]]?.trim() || "";
        fields[k] = ["quantity", "mrp", "ptr", "ptc"].includes(k)
          ? (k === "quantity" && !val) || (val && !/^\d+(\.\d+)?$/.test(val))
            ? NaN
            : Number(val)
          : k === "expiry"
            ? val.replace(/^(\d\d)\/(\d{4})$/, "$2-$1")
            : val;
      });
      const r = medicineSchema.safeParse(fields);
      if (r.success) items.push(r.data);
      else
        errors.push(
          "Row " + (i + 2) + " — check " + r.error.issues[0].path.join("."),
        );
    });
  if (duplicate([...existing, ...items]))
    errors.push(
      "Duplicate medicine or batch. Edit existing stock or choose replace.",
    );
  return { errors, items };
}
