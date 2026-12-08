// Run after docs:build:server. UMAMI_SCRIPT_FILE points to a local copy of the
// public tracker. All browser requests are intercepted; no real visits are sent.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const site = "https://dmtx.msfpswlai.cn";
const analytics = "https://analytics.msfpswlai.cn";
const websiteId = "45fe4039-8ca9-40b0-8909-492e6173d956";
const root = path.resolve("docs/.vitepress/dist");
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".gif": "image/gif",
  ".woff2": "font/woff2",
};
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "content-type,x-umami-cache",
  "access-control-allow-methods": "GET,POST,OPTIONS",
};
async function waitFor(check, message) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (check()) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  assert.fail(message);
}
async function serve(context, tracker, records, blocked = false) {
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.origin === analytics) {
      if (blocked) return route.abort();
      if (url.pathname === "/script.js")
        return route.fulfill({ contentType: "text/javascript", body: tracker });
      if (url.pathname !== "/api/send") return route.abort();
      if (request.method() === "OPTIONS")
        return route.fulfill({ status: 204, headers: cors });
      assert.equal(request.method(), "POST");
      records.push(request.postDataJSON());
      return route.fulfill({
        contentType: "application/json",
        headers: cors,
        body: JSON.stringify({ cache: "qa-only" }),
      });
    }
    if (url.origin === "https://downloads.msfpswlai.cn")
      return route.fulfill({
        contentType: "application/zip",
        headers: {
          "content-disposition": 'attachment; filename="qa-only.zip"',
        },
        body: "download fixture",
      });
    if (url.origin !== site) return route.abort();
    const relative = decodeURIComponent(url.pathname).slice(1);
    let file = path.resolve(root, relative || "index.html");
    if (file !== root && !file.startsWith(root + path.sep))
      return route.abort();
    if (fs.existsSync(file) && fs.statSync(file).isDirectory())
      file = path.join(file, "index.html");
    if (!fs.existsSync(file) && fs.existsSync(file + ".html")) file += ".html";
    if (!fs.existsSync(file))
      return route.fulfill({ status: 404, body: "Missing" });
    return route.fulfill({
      contentType: mime[path.extname(file)] || "application/octet-stream",
      body: fs.readFileSync(file),
    });
  });
}
(async () => {
  assert(
    process.env.UMAMI_SCRIPT_FILE,
    "Set UMAMI_SCRIPT_FILE to the public tracker script.",
  );
  const tracker = fs.readFileSync(process.env.UMAMI_SCRIPT_FILE, "utf8");
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const records = [];
    const views = () => records.filter(({ payload }) => !payload.name);
    const context = await browser.newContext({ reducedMotion: "reduce" });
    await serve(context, tracker, records);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${site}/?utm_source=qa#entry`);
    await waitFor(() => views().length === 1, "First pageview missing");
    assert.equal(await page.locator("#umami-analytics").count(), 1);
    assert.equal(
      await page.locator("#umami-analytics").getAttribute("data-website-id"),
      websiteId,
    );
    assert.equal(
      await page.locator('link[rel="canonical"]').getAttribute("href"),
      `${site}/`,
    );
    await page.locator(".site-link").click();
    await page.locator(".vp-doc h1").waitFor();
    await waitFor(() => views().length === 2, "SPA pageview missing");
    await page.goBack();
    await waitFor(() => views().length === 3, "Back navigation missing");
    await page.goForward();
    await waitFor(() => views().length === 4, "Forward navigation missing");
    await page.evaluate(() => {
      location.hash = "qa-anchor";
      history.replaceState(history.state, "", "?private=excluded#qa-anchor");
    });
    await page.waitForTimeout(700);
    assert.equal(views().length, 4, "Query or hash caused duplicate tracking");
    assert.equal(await page.locator("#umami-analytics").count(), 1);
    await page.locator(".VPNavBarTitle a").click();
    await waitFor(() => views().length === 5, "Home navigation missing");
    const download = page.waitForEvent("download");
    await page.locator(".site-button").click();
    await download;
    await waitFor(
      () => records.some(({ payload }) => payload.name === "download-windows"),
      "Download click missing",
    );
    const clicks = records.filter(
      ({ payload }) => payload.name === "download-windows",
    );
    assert.equal(clicks.length, 1);
    assert.equal(clicks[0].payload.data.product, "remember-desktop");
    assert.equal(clicks[0].payload.data.platform, "windows-x64");
    for (const { payload } of records) {
      assert.equal(payload.website, websiteId);
      assert.equal(payload.hostname, "dmtx.msfpswlai.cn");
      const url = new URL(payload.url, site);
      assert.equal(url.search, "");
      assert.equal(url.hash, "");
    }
    assert.deepEqual(errors, []);
    const blocked = await browser.newContext({ reducedMotion: "reduce" });
    await serve(blocked, tracker, records, true);
    const fallback = await blocked.newPage();
    await fallback.goto(site);
    await fallback.locator(".site-link").click();
    await fallback.locator(".vp-doc h1").waitFor();
    assert.equal(views().length, 5, "Blocked collector still recorded traffic");
    console.log(
      "Umami checks passed: one tracker; initial/SPA/back/forward pageviews; query/hash exclusion; download event; blocked collector fallback. Real tracker, mocked collection responses; database writes not tested.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
