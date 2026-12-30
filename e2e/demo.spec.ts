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
  await section(p, "QR & signage");
  await expect(p.locator(".url-field input")).toHaveValue(
    /\/store\/sample-pharmacy$/,
  );
  const download = p.waitForEvent("download");
  await btn(p, "Download QR PNG").click();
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
