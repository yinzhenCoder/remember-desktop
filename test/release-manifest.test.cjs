const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const { createManifest } = require("../scripts/release-manifest.cjs");
const { version } = require("../package.json");

test("server release manifest hashes the actual file and pins its immutable address", () => {
  const base = path.resolve(".cache/release-tests");
  fs.mkdirSync(base, { recursive: true });
  const directory = fs.mkdtempSync(path.join(base, "manifest-"));
  const binary = path.join(directory, "BarrageReminder-Windows-x64.zip");
  const bytes = Buffer.from("release-fixture");
  try {
    fs.writeFileSync(binary, bytes);
    const manifest = createManifest(binary);
    assert.equal(manifest.product, "remember-desktop");
    assert.equal(manifest.version, version);
    assert.equal(manifest.assets[0].size, bytes.length);
    assert.equal(
      manifest.assets[0].sha256,
      crypto.createHash("sha256").update(bytes).digest("hex"),
    );
    assert.equal(
      manifest.assets[0].url,
      `https://downloads.msfpswlai.cn/remember-desktop/v${version}/BarrageReminder-Windows-x64.zip`,
    );
    assert.throws(() =>
      createManifest(binary, "http://downloads.msfpswlai.cn"),
    );
    assert.throws(() =>
      createManifest(binary, "https://user:password@example.com"),
    );
    assert.throws(() => createManifest(binary, "https://example.com/subpath"));
  } finally {
    assert.equal(path.dirname(directory), base);
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
