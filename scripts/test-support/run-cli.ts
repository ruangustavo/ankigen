import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const cliEntry = fileURLToPath(new URL("../../packages/cli/src/main.ts", import.meta.url));

export type CliRun = {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
};

export function runCli(args: readonly string[], options: { readonly cwd: string; readonly stdin?: string }): Promise<CliRun> {
  return new Promise((resolve) => {
    const child = execFile("bun", ["--conditions", "ankigen-source", cliEntry, ...args], { cwd: options.cwd }, (error, stdout, stderr) => {
      resolve({ exitCode: error === null ? 0 : (child.exitCode ?? 1), stdout, stderr });
    });

    child.stdin?.end(options.stdin ?? "");
  });
}
