const { createHash, randomUUID } = require("node:crypto");
const { createWriteStream } = require("node:fs");
const { rename, rm } = require("node:fs/promises");
const { Transform } = require("node:stream");
const { pipeline } = require("node:stream/promises");

const base = "https://downloads.msfpswlai.cn/remember-desktop";
const filename = "BarrageReminder-Windows-x64.zip";
const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const maxSize = 512 * 1024 * 1024;

function compareVersions(left, right) {
  const current = right.split(".").map(BigInt);
  for (const [index, part] of left.split(".").map(BigInt).entries()) {
    if (part !== current[index]) return part > current[index] ? 1 : -1;
  }
  return 0;
}

async function checkUpdate(current, request = fetch) {
  let manifest;
  try {
    const response = await request(`${base}/latest.json`, {
      redirect: "error",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) throw Error();
    manifest = await response.json();
  } catch {
    throw Error("暂时无法读取下载中心的更新清单，请稍后再试。");
  }

  const invalid = "下载中心的更新清单无效。";
  const version = manifest?.version;
  if (
    manifest?.schemaVersion !== 1 ||
    manifest.product !== "remember-desktop" ||
    typeof version !== "string" ||
    !stableVersion.test(version)
  )
    throw Error(invalid);
  if (compareVersions(version, current) <= 0) return null;

  const url = `${base}/v${version}/${filename}`;
  const asset = Array.isArray(manifest.assets)
    ? manifest.assets.find(
        (entry) => entry?.platform === "windows" && entry.arch === "x64",
      )
    : undefined;
  if (
    asset?.file !== filename ||
    asset.url !== url ||
    !Number.isSafeInteger(asset.size) ||
    asset.size <= 0 ||
    asset.size > maxSize ||
    typeof asset.sha256 !== "string" ||
    !/^[0-9a-f]{64}$/i.test(asset.sha256)
  )
    throw Error(invalid);
  return {
    version,
    filename,
    url,
    size: asset.size,
    sha256: asset.sha256.toLowerCase(),
  };
}

async function downloadUpdate(release, destination, request = fetch) {
  const temporary = `${destination}.${randomUUID()}.download`;
  try {
    const response = await request(release.url, {
      redirect: "error",
      signal: AbortSignal.timeout(15 * 60_000),
    });
    if (!response.ok || !response.body) throw Error();
    const hash = createHash("sha256");
    let size = 0;
    const verify = new Transform({
      transform(chunk, encoding, callback) {
        size += chunk.length;
        if (size > release.size)
          return callback(Error("下载文件超出清单大小。"));
        hash.update(chunk);
        callback(null, chunk);
      },
    });
    await pipeline(
      response.body,
      verify,
      createWriteStream(temporary, { flags: "wx" }),
    );
    if (size !== release.size || hash.digest("hex") !== release.sha256)
      throw Error("更新包校验失败。");
    await rename(temporary, destination);
  } catch (error) {
    await rm(temporary, { force: true });
    throw Error("下载或校验更新包失败，请检查网络和保存位置。", {
      cause: error,
    });
  }
}

module.exports = { checkUpdate, downloadUpdate };
