import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
  encoding: "utf8",
  cwd: repoRoot,
})
  .split("\0")
  .filter(Boolean);
const blocked = [
  { name: "private key", pattern: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/i },
  { name: "GitHub token", pattern: /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/ },
  { name: "OpenAI-style key", pattern: /\bsk-[A-Za-z0-9]{20,}\b/ },
  { name: "AWS access key", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "Cloudborne production host", pattern: new RegExp(["api", "cloudborne", "cn"].join("\\."), "i") },
  { name: "production deployment path", pattern: new RegExp(["/opt/sub2api", "runtime-backups"].join("|"), "i") },
];

const findings = [];
for (const file of files) {
  if (file === "scripts/security-scan.mjs") continue;
  let content;
  try {
    content = readFileSync(new URL(file, `file://${repoRoot}/`), "utf8");
  } catch {
    continue;
  }
  for (const rule of blocked) {
    if (rule.pattern.test(content)) findings.push(`${file}: ${rule.name}`);
  }
}

if (findings.length) {
  console.error("Public boundary scan failed:");
  for (const finding of findings) console.error(`- ${finding}`);
  process.exit(1);
}

console.log(`Public boundary scan passed (${files.length} tracked files).`);
