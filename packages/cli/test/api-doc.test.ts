import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

describe("skill API reference", () => {
  it("matches the source (run `pnpm gen:api` after changing exports or doc comments)", () => {
    const run = () => execFileSync(path.join(repo, "node_modules/.bin/tsx"), [path.join(repo, "scripts/gen-api.ts"), "--check"], { stdio: "pipe" }).toString();
    expect(run).not.toThrow();
  }, 120_000);
});
