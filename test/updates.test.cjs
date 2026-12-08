const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const {
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { test } = require("node:test");
const { checkUpdate, downloadUpdate } = require("../src/updates.cjs");

const packageBytes = Buffer.from("update test");
const manifest = {
  schemaVersion: 1,
  product: "remember-desktop",
  version: "0.4.10",
  assets: [
    {
      platform: "windows",
      arch: "x64",
      file: "BarrageReminder-Windows-x64.zip",
      size: packageBytes.length,
      sha256: createHash("sha256").update(packageBytes).digest("hex"),
      url: "https://downloads.msfpswlai.cn/remember-desktop/v0.4.10/BarrageReminder-Windows-x64.zip",
    },
  ],
};

test("checks version numbers and accepts only the versioned download center ZIP", async () => {
  const request = async (url, options) => {
    assert.equal(
      url,
      "https://downloads.msfpswlai.cn/remember-desktop/latest.json",
    );
    assert.equal(options.redirect, "error");
    return Response.json(manifest);
  };
  assert.equal(
    (await checkUpdate("0.4.9", request)).url,
    manifest.assets[0].url,
  );
  assert.equal(await checkUpdate("0.5.0", request), null);
  assert.equal(await checkUpdate("0.4.10", request), null);
  const unsafe = structuredClone(manifest);
  unsafe.assets[0].url = "https://github.com/example/package.zip";
  await assert.rejects(
    checkUpdate("0.4.9", async () => Response.json(unsafe)),
    /清单无效/,
  );
});

test("downloads to the chosen path only after size and SHA-256 verification", async () => {
  const release = await checkUpdate("0.4.9", async () =>
    Response.json(manifest),
  );
  const directory = await mkdtemp(join(tmpdir(), "remember-update-"));
  const destination = join(directory, release.filename);
  try {
    await writeFile(destination, "previous file");
    await assert.rejects(
      downloadUpdate(
        release,
        destination,
        async () => new Response(Buffer.alloc(release.size)),
      ),
      /校验更新包失败/,
    );
    assert.equal(await readFile(destination, "utf8"), "previous file");
    assert.deepEqual(await readdir(directory), [release.filename]);
    await downloadUpdate(release, destination, async (url, options) => {
      assert.equal(url, release.url);
      assert.equal(options.redirect, "error");
      return new Response(packageBytes);
    });
    assert.deepEqual(await readFile(destination), packageBytes);
    assert.deepEqual(await readdir(directory), [release.filename]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
