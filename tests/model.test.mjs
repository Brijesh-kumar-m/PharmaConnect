import {
  seed,
  workspaceSchema,
  importCSV,
  toCSV,
  publish,
  newStore,
  emptyProfile,
} from "../lib/pharma.ts";
import { qrSVG } from "../lib/qr.ts";
import assert from "node:assert/strict";
const w = seed();
assert(workspaceSchema.safeParse(w).success);
const a = w.stores[0],
  b = newStore({ ...emptyProfile, name: "Example store" });
assert.equal(b.inventory.length, 0);
assert.notEqual(a.id, b.id);
const old = a.published.items[0].quantity;
a.inventory[0].quantity = 1;
assert.equal(a.published.items[0].quantity, old);
assert.equal(publish(a).published.items[0].quantity, 1);
assert.equal(importCSV(toCSV(a.inventory)).length, a.inventory.length);
assert.throws(() => importCSV("name,quantity\nBad,-5"));
assert.throws(() => importCSV("name,quantity\nBad,abc"));
assert.match(
  qrSVG("https://example.org/store/sample"),
  /viewBox="0 0 [0-9]+ [0-9]+"/,
);
console.log(
  "PASS: workspace validation, store isolation, snapshot copy, CSV roundtrip and invalid-row validation, QR dimensions",
);
