// Writes the host service worker with the list of files it keeps offline.
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const build = path.join(root, "build");

const files = [
  "/index.html",
  "/images/icons/favicon.svg",
  ...fs
    .readdirSync(path.join(build, "assets"))
    .sort()
    .map((name) => "/assets/" + name),
];

const hash = crypto.createHash("sha256");
files.forEach((file) => {
  hash.update(file).update(fs.readFileSync(path.join(build, file)));
});

const worker = fs
  .readFileSync(path.join(root, "host", "sw.js"), "utf8")
  .replace("__VERSION__", () => hash.digest("hex").slice(0, 16))
  .replace("__FILES__", () => JSON.stringify(files));

fs.writeFileSync(path.join(build, "sw.js"), worker);
fs.writeFileSync(path.join(build, "service-worker.js"), worker);
