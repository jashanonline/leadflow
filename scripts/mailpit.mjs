// Starts Mailpit, the local test inbox. Uses an installed copy, or downloads the
// official release once into .tools/ and checks it against a known SHA-256.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const VERSION = "v1.35.1";
const FILES = {
  "win32-x64": ["windows-amd64.zip", "9d2c3cff5066130b4ec441a6d4e8bc53bc291ad9eaaab640ae120f912d708d27"],
  "win32-arm64": ["windows-arm64.zip", "bceff850783c924a67ca5dbe9ee56efdaf651bc90f6d91d40058a17afaac41cd"],
  "darwin-x64": ["darwin-amd64.tar.gz", "53ef44158d9219f17f6373f7f5abee0febe65f1affecff3808b2390e7932484b"],
  "darwin-arm64": ["darwin-arm64.tar.gz", "b4a10f859ceaef30f19aa320571a4ea0c885d127e67dcede2bb4da66dd15443a"],
  "linux-x64": ["linux-amd64.tar.gz", "f4c0d62fcb32faa9747037990dc7667a255224055c9ed482511448fd85e94e20"],
  "linux-arm64": ["linux-arm64.tar.gz", "50d1fbf5d9bb63c0eb283ec6061ae3bbe22ad37ec18115687303355514730874"],
};
const windows = process.platform === "win32";
const folder = resolve(".tools", `mailpit-${VERSION}`);
const local = join(folder, windows ? "mailpit.exe" : "mailpit");
const smtp = process.env.MAILPIT_SMTP_PORT ?? "1025";
const web = process.env.MAILPIT_WEB_PORT ?? "8025";

async function download() {
  const [name, expected] = FILES[`${process.platform}-${process.arch}`] ?? [];
  if (!name) throw new Error("There is no Mailpit download for this computer. Use Docker: docker compose up -d");
  console.log(`Downloading Mailpit ${VERSION} (once)`);
  const response = await fetch(`https://github.com/axllent/mailpit/releases/download/${VERSION}/mailpit-${name}`);
  if (!response.ok) throw new Error(`The Mailpit download failed (${response.status}).`);
  const data = Buffer.from(await response.arrayBuffer());
  if (createHash("sha256").update(data).digest("hex") !== expected) throw new Error("The Mailpit download is damaged or changed, so it was not used.");
  mkdirSync(folder, { recursive: true });
  const archive = join(folder, name);
  writeFileSync(archive, data);
  // Windows has its own tar, which also opens zip files.
  const tar = windows ? join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  const unpacked = spawnSync(tar, ["-xf", archive, "-C", folder], { stdio: "inherit" });
  rmSync(archive);
  if (unpacked.status !== 0) throw new Error("The Mailpit download could not be unpacked.");
}

const running = await fetch(`http://127.0.0.1:${web}/api/v1/info`).then((r) => r.ok, () => false);
if (running) {
  console.log(`Mailpit is already running: http://localhost:${web}`);
  setInterval(() => {}, 1 << 30); // Stay open, so "npm run dev:all" keeps running.
} else {
  const installed = spawnSync("mailpit", ["version", "--no-release-check"], { stdio: "ignore" }).status === 0;
  if (!installed && !existsSync(local)) await download();
  const args = ["--listen", `127.0.0.1:${web}`, "--smtp", `127.0.0.1:${smtp}`, "--database", resolve(".tools", `inbox-${web}.db`), "--disable-version-check", "--quiet"];
  const child = spawn(installed ? "mailpit" : local, args, { stdio: "inherit" });
  console.log(`Test inbox: http://localhost:${web}`);
  for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill());
  child.on("error", (error) => {
    console.error(`Mailpit could not start: ${error.message}`);
    process.exit(1);
  });
  child.on("exit", (code) => process.exit(code ?? 0));
}
