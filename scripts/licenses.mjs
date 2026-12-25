import fs from "node:fs";
const { packages } = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
let notices = "BidToSite — Third-party packages and notices\n\n";
for (const [folder, meta] of Object.entries(packages)) {
  if (!folder) continue;
  notices +=
    folder.replaceAll("node_modules/", "") +
    " " +
    meta.version +
    " — " +
    meta.license +
    (meta.dev ? " (development)" : "") +
    "\n";
  if (meta.dev || !fs.existsSync(folder)) continue;
  for (const f of fs
    .readdirSync(folder)
    .filter((f) => /^(license|notice|copying)(\..*)?$/i.test(f)))
    if (fs.statSync(folder + "/" + f).isFile())
      notices += fs.readFileSync(folder + "/" + f, "utf8") + "\n\n";
}
fs.writeFileSync("public/THIRD_PARTY.txt", notices);
