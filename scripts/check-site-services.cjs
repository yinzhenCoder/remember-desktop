// Run after building with the two VITE_* service origins used below.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const root = path.resolve("docs/.vitepress/dist");
    const mime = {
      ".html": "text/html",
      ".js": "text/javascript",
      ".css": "text/css",
      ".svg": "image/svg+xml",
      ".png": "image/png",
      ".gif": "image/gif",
    };
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "stats.msfpswlai.cn") {
        if (url.pathname === "/count.js")
          return route.fulfill({
            contentType: "text/javascript",
            body: "window.recorded=[];window.goatcounter.count=function(data){window.recorded.push(data)};",
          });
        return route.fulfill({
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: '{"count":"123"}',
        });
      }
      if (url.hostname === "comments.msfpswlai.cn")
        return route.fulfill({
          contentType: "application/json",
          headers: { "access-control-allow-origin": "*" },
          body: '{"errno":0,"data":{"count":0,"data":[],"pageSize":10,"totalPages":0}}',
        });
      if (url.hostname !== "barrage.local") return route.abort();
      const relative = decodeURIComponent(url.pathname).replace(
        /^\/remember-desktop\/?/,
        "",
      );
      let file = path.resolve(root, relative || "index.html");
      if (!file.startsWith(root + path.sep)) return route.abort();
      if (!fs.existsSync(file) && fs.existsSync(file + ".html"))
        file += ".html";
      if (!fs.existsSync(file))
        return route.fulfill({ status: 404, body: "Missing" });
      return route.fulfill({
        contentType: mime[path.extname(file)] || "application/octet-stream",
        body: fs.readFileSync(file),
      });
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("https://barrage.local/remember-desktop/");
    await page.getByText("累计访问 123 次").waitFor();
    await page.waitForFunction(() => window.recorded?.length === 1);
    await page.locator('.site-activity a[href$="/guestbook"]').click();
    await page.locator(".guestbook-status").waitFor();
    await page.waitForFunction(() => window.recorded?.length === 2);
    await page.evaluate(() => {
      location.hash = "test-anchor";
    });
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.recorded.length), 2);
    assert.equal(
      await page.locator('.guestbook input[type="password"]').count(),
      0,
    );
    assert.equal(await page.locator(".wl-editor").count(), 0);
    await page.evaluate(() => document.documentElement.classList.add("dark"));
    const output = path.resolve(".cache/site-qa");
    fs.mkdirSync(output, { recursive: true });
    await page.screenshot({
      path: path.join(output, "guestbook-dark.png"),
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    console.log(
      "Service UI checks passed: counter, SPA navigation, anchor exclusion, paused comments fallback, dark mode; statistics response mocked.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
