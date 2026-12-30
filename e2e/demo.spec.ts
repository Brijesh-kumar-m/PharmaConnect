import { test, expect, type Page } from "@playwright/test";
const btn = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
async function fits(p: Page) {
  await p.evaluate(() => document.fonts.ready.then(() => true));
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1);
}
async function section(p: Page, name: string) {
  if (await btn(p, "Open menu").isVisible()) await btn(p, "Open menu").click();
  await p
    .locator(".sidebar")
    .getByRole("button", { name, exact: true })
    .click();
  await fits(p);
}
async function start(p: Page) {
  await p.goto("/");
  await btn(p, "Try dashboard").click();
  await expect(btn(p, "Exit demo")).toBeVisible();
  await fits(p);
}
test("public landing, sample medicine search, filters and translations", async ({
  page: p,
}) => {
  await p.goto("/");
  await fits(p);
  await btn(p, "हिंदी").click();
  await expect(p.getByText("आपकी फ़ार्मेसी, अब ऑनलाइन।")).toBeVisible();
  await btn(p, "English").click();
  await p.getByRole("link", { name: "View sample store" }).click();
  await expect(p.getByText(/Sample store/)).toBeVisible();
  await fits(p);
  await p.getByLabel("Search medicines").fill("glucose");
  await expect(p.getByText("Glucose powder").first()).toBeVisible();
  await btn(p, "In stock only").click();
  await expect(p.getByText("No matching medicines")).toBeVisible();
  await btn(p, "Clear search").click();
  await btn(p, "हिंदी").click();
  await expect(p.getByLabel("दवा खोजें")).toBeVisible();
  await fits(p);
});
test("draft edits and reviewed stock stay local, demo QR downloads", async ({
  page: p,
}) => {
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (r.method() !== "GET" && r.url().includes("/api/")) errors.push(r.url());
  });
  await start(p);
  await section(p, "Medicine inventory");
  await btn(p, "Add medicine").click();
  await p.getByLabel("Medicine name").fill("Demo kit");
  await p.getByLabel("Quantity").fill("18");
  await btn(p, "Save medicine").click();
  await expect(p.getByText("Medicine saved to draft inventory")).toBeVisible();
  await btn(p, "Import Excel / CSV").click();
  await p.locator('input[type=file][accept*="csv"]').setInputFiles({
    name: "demo.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Medicine name,Quantity\nDemo dressing,27\n"),
  });
  await p.getByRole("button", { name: /Append 1 item/ }).click();
  await expect(p.getByText("Imported draft stock")).toBeVisible();
  await btn(p, "Publish stock").click();
  await expect(btn(p, "Publish snapshot")).toBeDisabled();
  await p.locator(".confirm input").check();
  await btn(p, "Publish snapshot").click();
  await expect(p.getByText("Stock published", { exact: true })).toBeVisible();
  await section(p, "My website");
  const popup = p.waitForEvent("popup");
  await p.getByRole("link", { name: "Open website" }).click();
  const preview = await popup;
  await expect(preview).toHaveURL(/\/demo\/sharma-medical-demo$/);
  await preview.getByLabel("Search medicines").fill("Demo");
  for (const item of ["Demo kit", "Demo dressing"])
    await expect(preview.getByText(item).first()).toBeVisible();
  await preview.close();
  await section(p, "WhatsApp & QR");
  await expect(p.locator(".pc-qr-destination a")).toHaveAttribute(
    "href",
    /\/demo\/sharma-medical-demo$/,
  );
  const download = p.waitForEvent("download");
  await btn(p, "Download PNG").click();
  expect((await download).suggestedFilename()).toMatch(/-qr.png$/);
  expect(
    (await (await p.request.get("/api/public/sample-pharmacy/stock")).json())
      .items,
  ).toHaveLength(12);
  expect(errors).toEqual([]);
});
test("demo blocks sign-in, documents, private APIs and reminders", async ({
  page,
  request,
  baseURL,
}) => {
  await start(page);
  await section(page, "Drug licence");
  await expect(page.locator('input[type=file][accept*="pdf"]')).toBeDisabled();
  await page.goto("/login");
  await expect(page.getByText(/sign-in is disabled/)).toBeVisible();
  await expect(page.locator("form")).toHaveCount(0);
  const r = await request.post("/api/auth", {
    headers: { origin: baseURL! },
    form: { action: "register" },
    maxRedirects: 0,
  });
  expect(r.status()).toBe(303);
  expect(r.headers().location).toContain("reason=setup");
  expect(
    (
      await request.post("/api/auth", {
        headers: { origin: "https://invalid.example" },
        form: { action: "register" },
        maxRedirects: 0,
      })
    ).status(),
  ).toBe(403);
  expect((await request.get("/api/cron/reminders")).status()).toBe(204);
  for (const path of [
    "workspace",
    "inventory",
    "document/demo-sharma",
    "platform",
  ])
    expect((await request.get("/api/" + path)).status()).toBe(401);
  expect(
    (
      await request.post("/api/workspace", { data: { action: "create" } })
    ).status(),
  ).toBe(401);
  expect((await request.get("/api/public/private/stock")).status()).toBe(404);
  const sample = await request.get("/api/public/sample-pharmacy/stock");
  expect(sample.status()).toBe(200);
  expect(await sample.text()).not.toMatch(
    /"(owner|quantity|batch|expiry|ptr|ptc|mrp|document|members|licenceExpiry)"/,
  );
});

test("shared dashboard link restores this browser's selection and allows a clean reset", async ({
  page: p,
}) => {
  await p.goto("/demo");
  await expect(btn(p, "Exit demo")).toBeVisible();
  if (await btn(p, "Open menu").isVisible()) await btn(p, "Open menu").click();
  await p.getByLabel("Switch pharmacy").selectOption("demo-o2");
  await expect(p.getByText("Store switched")).toBeVisible();
  await p.reload();
  await expect(p.getByLabel("Switch pharmacy")).toHaveValue("demo-o2");
  await section(p, "Settings");
  p.once("dialog", (dialog) => dialog.accept());
  await btn(p, "Reset demo").click();
  await expect(p.getByLabel("Switch pharmacy")).toHaveValue("demo-sharma");
  await btn(p, "Exit demo").click();
  await expect(btn(p, "Try dashboard")).toBeVisible();
});

test("gallery previews all retail and hospital designs on both screen sizes", async ({
  page: p,
}) => {
  await p.goto("/templates");
  const dialog = p.getByRole("dialog");
  for (const kind of ["Retail", "Hospital"]) {
    if (kind === "Hospital") await btn(p, kind).click();
    await expect(p.locator(".pc-card")).toHaveCount(10);
    await expect(p.locator(".pc-card .pro")).toHaveCount(6);
    for (const id of kind === "Retail"
      ? [
          "local",
          "quick",
          "corner",
          "index",
          "grove",
          "orbit",
          "marigold",
          "shelf",
          "almanac",
          "lantern",
        ]
      : [
          "reception",
          "register",
          "lobby",
          "ledger",
          "atrium",
          "pulse",
          "concourse",
          "rounds",
          "beacon",
          "terrace",
        ]) {
      const card = p.locator(`.pc-card:has([data-design="${id}"])`);
      await card.locator(".pc-thumb").click();
      await expect(dialog.locator(".shop")).toHaveAttribute("data-design", id);
      await dialog.getByLabel("Search medicines").fill("ORS");
      await expect(dialog.locator(".catalogue li")).toHaveCount(1);
      await dialog.getByText("हिंदी", { exact: true }).click();
      await expect(dialog.getByLabel("दवा खोजें")).toBeVisible();
      await fits(p);
      expect(
        await dialog
          .locator(".shop")
          .evaluate((x) => x.scrollWidth - x.clientWidth),
      ).toBeLessThanOrEqual(1);
      await dialog.getByRole("button", { name: "Close preview" }).click();
    }
  }
});
test("owners choose an available design, save, publish and preview premium without applying it on Basic", async ({
  page: p,
}) => {
  await start(p);
  await section(p, "My website");
  await btn(p, "Use template · Grove").click();
  await btn(p, "Save draft").click();
  await expect(p.getByText(/Template saved/)).toBeVisible();
  await btn(p, "Publish website").click();
  await p.locator(".confirm input").check();
  await btn(p, "Publish snapshot").click();
  await expect(
    p.getByText("Website and stock published", { exact: true }),
  ).toBeVisible();
  const popup = p.waitForEvent("popup");
  await p.getByRole("link", { name: "Open website" }).click();
  const w = await popup;
  await expect(w.locator(".shop")).toHaveAttribute("data-design", "grove");
  await w.close();
  if (await btn(p, "Open menu").isVisible()) await btn(p, "Open menu").click();
  await p.getByLabel("Switch pharmacy").selectOption("demo-o2");
  await expect(p.getByText("Store switched")).toBeVisible();
  await section(p, "My website");
  await btn(p, "Preview Atrium").click();
  await expect(p.getByRole("dialog").locator(".shop")).toHaveAttribute(
    "data-design",
    "atrium",
  );
  await btn(p, "View Professional").click();
  await expect(p.getByText("Basic plan", { exact: true })).toBeVisible();
  await section(p, "My website");
  await expect(btn(p, "Selected · Reception")).toBeDisabled();
});
test("pricing, plan filter and public visitor information", async ({
  page: p,
}) => {
  await p.goto("/pricing");
  const table = p.getByRole("table");
  await expect(table).toContainText("₹199");
  await expect(table).toContainText("₹399");
  await expect(p.getByText("₹0 during personal testing")).toBeVisible();
  await fits(p);
  await btn(p, "Basic 4").click();
  await expect(p.locator(".pc-card")).toHaveCount(4);
  await expect(p.locator(".pc-bulletin")).toHaveCount(0);
  await btn(p, "Professional 6").click();
  await expect(p.locator(".pc-card")).toHaveCount(6);
  await btn(p, "Preview Shelf").click();
  const dialog = p.getByRole("dialog");
  await expect(dialog.locator(".pc-bulletin")).toContainText("east entrance");
  await dialog
    .locator(".pc-shelves")
    .getByRole("button", { name: "Sachet" })
    .click();
  await expect(dialog.locator(".catalogue li")).toHaveCount(1);
  await dialog.getByRole("button", { name: "हिंदी" }).click();
  await expect(dialog.locator(".pc-bulletin")).toContainText("पूर्वी");
  await dialog.getByRole("button", { name: "Close preview" }).click();
  await btn(p, "हिंदी").click();
  await expect(table).toContainText("सुविधाएँ");
  await fits(p);
});

test("three plan cards open the matching templates and hospital desk search", async ({
  page: p,
}) => {
  await p.goto("/pricing");
  await expect(p.locator(".pc-offer")).toHaveCount(3);
  await expect(p.getByRole("table")).toContainText("₹799");
  await btn(p, "Explore Basic").click();
  await expect(p.locator(".pc-card")).toHaveCount(4);
  await btn(p, "Explore Professional").click();
  await expect(p.locator(".pc-card")).toHaveCount(10);
  await btn(p, "Explore Hospital").click();
  await expect(btn(p, "Hospital")).toHaveAttribute("aria-pressed", "true");
  await fits(p);
  for (const name of ["Rounds", "Reception", "Beacon"]) {
    await btn(p, "Preview " + name).click();
    const modal = p.getByRole("dialog");
    const search = modal.getByLabel("Search counters", { exact: true });
    await search.fill("third floor");
    await expect(
      modal.getByText("Inpatient pharmacy", { exact: true }),
    ).toBeVisible();
    await expect(modal.getByText("OPD desk", { exact: true })).toHaveCount(0);
    await search.fill("invalid location");
    await expect(modal.getByText(/No matching counters/)).toBeVisible();
    await search.fill("billing");
    await modal.getByRole("button", { name: "हिंदी" }).click();
    await expect(modal.getByLabel("काउंटर खोजें")).toHaveValue("billing");
    await expect(
      modal.getByText("Billing desk", { exact: true }),
    ).toBeVisible();
    expect(
      await modal
        .locator(".shop")
        .evaluate((el) => el.scrollWidth - el.clientWidth),
    ).toBeLessThanOrEqual(1);
    await btn(p, "Close preview").click();
  }
  await p.setViewportSize({ width: 320, height: 770 });
  await btn(p, "हिंदी").click();
  await fits(p);
  await expect(p.getByRole("table")).toContainText("₹799");
  await expect(p.getByText("अधिकतम 12 फ़ार्मेसी काउंटर")).toBeVisible();
});

test("first publication shows exact blockers and prevents sharing or locking an unsaved URL", async ({
  page: p,
}) => {
  await start(p);
  if (await btn(p, "Open menu").isVisible()) await btn(p, "Open menu").click();
  await btn(p, "Add pharmacy").click();
  await p.getByLabel("Store name").fill("New retail store");
  await btn(p, "Create pharmacy").click();
  await expect(p.getByText(/Store created/)).toBeVisible();
  await section(p, "My website");
  await expect(p.getByTitle("Copy URL")).toBeDisabled();
  await expect(p.locator(".pc-publish-checks")).toContainText("Full address");
  await expect(p.locator(".pc-publish-checks")).toContainText(
    "Pharmacist photo",
  );
  await p.getByLabel("Store URL name").fill("new-address");
  await btn(p, "Publish website").click();
  await expect(p.locator(".toast.fault")).toContainText(
    "Save the website address",
  );
  await expect(p.getByRole("dialog")).toHaveCount(0);
  await btn(p, "Save address").click();
  await expect(p.getByLabel("Reserved address")).toHaveValue(
    /\/demo\/new-address$/,
  );
  await btn(p, "Publish website").click();
  await expect(btn(p, "Publish snapshot")).toBeDisabled();
  await p
    .getByRole("dialog")
    .getByRole("button", { name: /Pharmacist photo/ })
    .click();
  await expect(p.getByLabel("Full name")).toBeVisible();
  await fits(p);
  const data = await p.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 650;
    const ctx = canvas.getContext("2d")!;
    const pixels = ctx.createImageData(650, 650);
    for (let i = 0; i < pixels.data.length; i += 4) {
      pixels.data[i] = ((i * 71) >>> 7) % 256;
      pixels.data[i + 1] = ((i * 709) >>> 12) % 256;
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    return canvas.toDataURL("image/jpeg", 1).split(",")[1];
  });
  const buffer = Buffer.from(data, "base64");
  expect(buffer.length).toBeGreaterThan(120000);
  await p
    .getByLabel("Pharmacist photo")
    .setInputFiles({ name: "test.jpg", mimeType: "image/jpeg", buffer });
  const preview = p.getByAltText("Pharmacist preview");
  await expect(preview).toBeVisible();
  expect((await preview.getAttribute("src"))!.length).toBeLessThanOrEqual(
    160100,
  );
  await btn(p, "Save changes").click();
  await btn(p, "Review website").click();
  await expect(p.locator(".pc-publish-checks")).not.toContainText(
    "Pharmacist photo",
  );
  await fits(p);
});

test("medicine expiry errors stay beside the field, corrections and edits persist", async ({
  page: p,
}) => {
  await start(p);
  await btn(p, "Add medicine").click();
  const dialog = p.getByRole("dialog");
  const name = dialog.getByLabel("Medicine name");
  const expiry = dialog.getByLabel("Expiry (YYYY-MM)");
  const qty = dialog.getByLabel("Quantity");
  await name.fill("Expiry test item");
  for (const [label, value] of [
    ["Quantity", "050"],
    ["MRP (₹)", "0130"],
    ["PTR (₹)", "056"],
    ["PTC (₹)", "055"],
  ]) {
    const input = dialog.getByLabel(label);
    await expect(input).toHaveValue("");
    await expect(input).not.toHaveAttribute("placeholder", "0");
    await input.fill("0");
    await input.press("Backspace");
    await expect(input).toHaveValue("");
    await input.pressSequentially(value);
    await input.blur();
    await expect(input).toHaveValue(String(Number(value)));
  }
  await dialog.getByLabel("Batch number").fill("T01");
  await expiry.fill("2030-13");
  await btn(p, "Save medicine").click();
  await expect(expiry).toBeFocused();
  await expect(expiry).toHaveAttribute("aria-invalid", "true");
  await expect(dialog.getByRole("alert")).toContainText("Enter a valid month");
  await expect(name).toHaveValue("Expiry test item");
  await expect(p.locator(".toast.fault")).toHaveCount(0);
  await fits(p);
  await expiry.fill("2030-6");
  await expect(dialog.getByRole("alert")).toHaveCount(0);
  await btn(p, "Save medicine").click();
  await expect(p.getByText("Medicine saved to draft inventory")).toBeVisible();
  await section(p, "Medicine inventory");
  const edit = p
    .getByRole("row")
    .filter({ hasText: "Expiry test item" })
    .getByTitle("Edit medicine");
  await edit.click();
  await expect(expiry).toHaveValue("2030-06");
  await expect(qty).toHaveValue("50");
  await expect(dialog.getByLabel("MRP (₹)")).toHaveValue("130");
  await expect(dialog.getByLabel("PTR (₹)")).toHaveValue("56");
  await expect(dialog.getByLabel("PTC (₹)")).toHaveValue("55");
  await expect(dialog.getByLabel("Batch number")).toHaveValue("T01");
  await qty.fill("1.5");
  await btn(p, "Save medicine").click();
  await expect(qty).toBeFocused();
  await expect(dialog.getByRole("alert")).toContainText("whole number");
  await qty.fill("0");
  for (const label of ["MRP (₹)", "PTR (₹)", "PTC (₹)"]) {
    const price = dialog.getByLabel(label);
    await price.clear();
    await expect(price).toHaveValue("");
  }
  await dialog.getByLabel("MRP (₹)").pressSequentially("100.50");
  await dialog.getByLabel("PTR (₹)").pressSequentially("0.50");
  await expiry.fill("07/2031");
  await btn(p, "Save medicine").click();
  await expect(dialog).toHaveCount(0);
  await edit.click();
  await expect(expiry).toHaveValue("2031-07");
  await expect(dialog.getByLabel("MRP (₹)")).toHaveValue("100.5");
  await expect(dialog.getByLabel("PTR (₹)")).toHaveValue("0.5");
  await expect(dialog.getByLabel("PTC (₹)")).toHaveValue("");
  await expect(qty).toHaveValue("0");
  await btn(p, "Cancel").click();
  await btn(p, "हिंदी").click();
  await btn(p, "दवा जोड़ें").click();
  await dialog.getByLabel("दवा का नाम").fill("परीक्षण");
  await dialog.getByLabel("मात्रा").fill("11");
  await dialog.getByLabel(/एक्सपायरी/).fill("2031-00");
  await btn(p, "दवा सेव करें").click();
  await expect(dialog.getByRole("alert")).toContainText("सही महीना");
  await dialog.getByLabel(/एक्सपायरी/).fill("2031-1");
  await btn(p, "दवा सेव करें").click();
  await expect(p.getByText("दवा ड्राफ़्ट स्टॉक में सेव हो गई।")).toBeVisible();
});

test("pharmacy WhatsApp is opt-in, published separately and localised for each medicine", async ({
  page: p,
}) => {
  await start(p);
  const preview = await p.context().newPage();
  const open = async () => {
    await preview.goto("/demo/sharma-medical-demo");
    await expect(preview.locator(".shop")).toBeVisible();
    await fits(preview);
  };
  const save = async (phone: string) => {
    await section(p, "WhatsApp & QR");
    const field = p.getByLabel("WhatsApp number with country code");
    await field.fill("123");
    await btn(p, "Save draft").click();
    await expect(field).toHaveAttribute("aria-invalid", "true");
    await field.fill(phone);
    await p.getByLabel("Enable WhatsApp enquiries").setChecked(!!phone);
    if (phone)
      await expect(
        p.getByRole("link", { name: "Test WhatsApp link" }),
      ).toHaveAttribute("href", "https://wa.me/919876543210");
    await btn(p, "Save draft").click();
    await expect(btn(p, "Review website")).toBeEnabled();
    await btn(p, "Review website").click();
  };
  const publish = async () => {
    await btn(p, "Publish website").click();
    await p.locator(".confirm input").check();
    await btn(p, "Publish snapshot").click();
    await expect(
      p.getByText("Website and stock published", { exact: true }),
    ).toBeVisible();
  };
  await open();
  await expect(preview.locator(".wa-contact")).toHaveCount(0);
  await save("+91 98765 43210");
  await open();
  await expect(preview.locator(".wa-contact")).toHaveCount(0);
  await publish();
  await open();
  const main = preview.locator(".wa-main");
  await expect(main).toHaveText("Ask About Medicine on WhatsApp");
  await expect(main).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/919876543210\?text=/,
  );
  const items = preview.locator(".catalogue li");
  await expect(items.locator(".wa-item")).toHaveCount(12);
  for (const row of await items.all()) {
    const link = row.locator(".wa-item");
    const url = new URL((await link.getAttribute("href"))!);
    expect(url.origin + url.pathname).toBe("https://wa.me/919876543210");
    expect(url.searchParams.get("text")).toContain(
      (await row.locator("b").innerText()).trim(),
    );
    await expect(link).toHaveAttribute("target", "_blank");
  }
  await btn(preview, "हिंदी").click();
  await expect(main).toHaveText("WhatsApp पर दवा की उपलब्धता पूछें");
  await preview.getByLabel("दवा खोजें").fill("glucose");
  await expect(items).toHaveCount(1);
  const link = new URL((await items.locator(".wa-item").getAttribute("href"))!);
  expect(link.searchParams.get("text")).toContain(
    "Glucose powder 100 g Powder उपलब्ध है?",
  );
  await fits(preview);
  await save("");
  await publish();
  await open();
  await expect(preview.locator(".wa-contact")).toHaveCount(0);
});

test("owners can scan, preview, print and download both QR posters. Visitors can only scan", async ({
  page: p,
}) => {
  test.setTimeout(85000);
  const { createRequire } = await import("node:module");
  const { readFileSync } = await import("node:fs");
  const { PNG } = createRequire(import.meta.url)("pngjs");
  const jsQR = (await import("jsqr")).default;
  function decode(bytes: Buffer) {
    const { data, width, height } = PNG.sync.read(bytes);
    return jsQR(new Uint8ClampedArray(data), width, height)?.data;
  }
  await start(p);
  await p.evaluate(() => {
    const w = JSON.parse(localStorage.getItem("pc-demo-v2")!);
    const [retail, hospital] = w.stores;
    for (const s of [retail, hospital]) {
      s.profile.whatsappEnabled = true;
      s.profile.whatsapp = s === retail ? "+91 90000 00000" : "+91 80000 00000";
      s.profile.pharmacist = "Test";
      s.profile.registration = "DEMO";
      s.inventory = retail.inventory;
      s.published = {
        ...retail.published,
        profile: s.profile,
        items: s.inventory,
      };
    }
    localStorage.setItem("pc-demo-v2", JSON.stringify(w));
  });
  await p.goto("/demo");
  await p.evaluate(() => {
    window.print = () => (document.body.dataset.printed = "yes");
  });
  const origin = new URL(p.url()).origin;
  for (const hospital of [false, true]) {
    const slug = hospital ? "o2-hospital-demo" : "sharma-medical-demo";
    const destinations = [
      origin + "/demo/" + slug,
      "https://wa.me/" + (hospital ? "918000000000" : "919000000000"),
    ];
    if (hospital) {
      if (await btn(p, "Open menu").isVisible())
        await btn(p, "Open menu").click();
      await p.getByLabel("Switch pharmacy").selectOption("demo-o2");
      await expect(p.getByText("Store switched")).toBeVisible();
      await btn(p, "हिंदी").click();
      await expect(btn(p, "EN")).toBeVisible();
    }
    await section(p, hospital ? "WhatsApp और QR" : "WhatsApp & QR");
    const cards = p.locator(".pc-qr-asset");
    await expect(cards).toHaveCount(2);
    const pub = await p.context().newPage();
    await pub.goto(destinations[0]);
    await expect(pub.locator(".pc-qr-code")).toHaveCount(2);
    if (hospital) await btn(pub, "हिंदी").click();
    await expect(pub.locator(".wa-connect")).toHaveAttribute(
      "href",
      destinations[1],
    );
    await expect(
      pub.locator(".pc-scan button, .pc-scan a, .pc-qr-tools, [download]"),
    ).toHaveCount(0);
    await fits(pub);
    for (const [i, dest] of destinations.entries()) {
      const card = cards.nth(i);
      await expect(card.locator(".pc-qr-destination a")).toHaveAttribute(
        "href",
        dest,
      );
      expect(decode(await card.locator(".pc-qr-code").screenshot())).toBe(dest);
      expect(decode(await pub.locator(".pc-qr-code").nth(i).screenshot())).toBe(
        dest,
      );
      await card
        .getByRole("button", {
          name: hospital ? "पहले देखें" : "Preview",
          exact: true,
        })
        .click();
      const dialog = p.getByRole("dialog");
      await expect(dialog.locator("img")).toBeVisible();
      await dialog.getByRole("button").click();
      const dl = p.waitForEvent("download");
      await card
        .getByRole("button", {
          name: hospital ? "PNG डाउनलोड करें" : "Download PNG",
          exact: true,
        })
        .click();
      const file = await dl;
      expect(file.suggestedFilename()).toBe(
        slug + (i ? "-whatsapp" : "-website") + "-qr.png",
      );
      const bytes = readFileSync(await file.path());
      expect(PNG.sync.read(bytes).width).toBeGreaterThanOrEqual(1500);
      expect(decode(bytes)).toBe(dest);
      await card
        .getByRole("button", {
          name: hospital ? "QR प्रिंट करें" : "Print QR",
          exact: true,
        })
        .click();
      await expect(p.locator("body")).toHaveAttribute("data-printed", "yes");
      await p.emulateMedia({ media: "print" });
      await expect(p.locator(".pc-qr-management")).not.toBeVisible();
      await expect(p.locator(".pc-qr-print img")).toHaveCount(1);
      const src = await p.locator(".pc-qr-print img").getAttribute("src");
      expect(decode(Buffer.from(src!.split(",")[1], "base64"))).toBe(dest);
      await p.emulateMedia({ media: "screen" });
      await p.evaluate(() => {
        delete document.body.dataset.printed;
        window.dispatchEvent(new Event("afterprint"));
      });
    }
    await pub.close();
  }
});
