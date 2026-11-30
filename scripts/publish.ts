import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { z } from "zod";

const publishedPackages = ["sdk", "cli", "mcp"] as const;
const semverPattern = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u;
const repositoryRoot = fileURLToPath(new URL("..", import.meta.url));

const publishArguments = z.tuple([z.string().regex(semverPattern, "expected a version like 1.2.3")]).rest(z.literal("--dry-run"));

function run(command: string, args: readonly string[], cwd: string): void {
  execFileSync(command, args, { cwd, stdio: "inherit" });
}

function setVersion(packageDirectory: string, version: string): void {
  const manifestPath = join(packageDirectory, "package.json");
  const manifest = readFileSync(manifestPath, "utf8");

  writeFileSync(manifestPath, manifest.replace(/"version": "[^"]*"/u, `"version": "${version}"`));
}

function packInto(packageDirectory: string, destination: string): string {
  const before = new Set(readdirSync(destination));

  run("bun", ["pm", "pack", "--destination", destination], packageDirectory);

  const tarball = readdirSync(destination).find((file) => !before.has(file));

  if (tarball === undefined) throw new Error(`bun pm pack wrote no tarball for ${packageDirectory}`);

  return join(destination, tarball);
}

const [version, ...flags] = publishArguments.parse(process.argv.slice(2));
const dryRun = flags.includes("--dry-run");
const packageDirectories = publishedPackages.map((name) => join(repositoryRoot, "packages", name));
const tarballDirectory = mkdtempSync(join(tmpdir(), "ankigen-publish-"));

for (const packageDirectory of packageDirectories) setVersion(packageDirectory, version);

run("bun", ["run", "build"], repositoryRoot);

for (const packageDirectory of packageDirectories) {
  const tarball = packInto(packageDirectory, tarballDirectory);

  run("npm", ["publish", tarball, "--access", "public", ...(dryRun ? ["--dry-run"] : [])], repositoryRoot);
}
