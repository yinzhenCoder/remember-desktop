const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { version } = require("../package.json");

function createManifest(
  binary,
  publicOrigin = "https://downloads.msfpswlai.cn",
) {
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version))
    throw new Error("Expected stable package version");
  const origin = new URL(publicOrigin);
  if (
    origin.protocol !== "https:" ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  )
    throw new Error("Expected HTTPS download origin");
  if (path.basename(binary) !== "BarrageReminder-Windows-x64.zip")
    throw new Error("Unexpected release filename");
  const size = fs.statSync(binary).size;
  if (!size || size > 512 * 1024 * 1024)
    throw new Error("Release size outside limits");
  const sha256 = crypto
    .createHash("sha256")
    .update(fs.readFileSync(binary))
    .digest("hex");
  return {
    schemaVersion: 1,
    product: "remember-desktop",
    version,
    publishedAt: new Date().toISOString(),
    notes: "",
    assets: [
      {
        platform: "windows",
        arch: "x64",
        file: path.basename(binary),
        size,
        sha256,
        url: `${origin.origin}/remember-desktop/v${version}/${path.basename(binary)}`,
      },
    ],
  };
}

if (require.main === module) {
  if (
    process.env.GITHUB_REF_TYPE === "tag" &&
    process.env.GITHUB_REF_NAME !== `v${version}`
  )
    throw new Error("Release tag must match package version");
  const binary = path.resolve(
    process.argv[2] || "BarrageReminder-Windows-x64.zip",
  );
  const destination = path.join(path.dirname(binary), "latest.json");
  fs.writeFileSync(
    destination,
    JSON.stringify(
      createManifest(binary, process.env.DOWNLOAD_ORIGIN),
      null,
      2,
    ) + "\n",
  );
  console.log(`Created ${path.basename(destination)} for v${version}`);
}
module.exports = { createManifest };
