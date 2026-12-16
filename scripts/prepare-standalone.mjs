import { cpSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const standaloneDirectory = resolve(".next/standalone");
const assets = [
  ["public", resolve(standaloneDirectory, "public")],
  [".next/static", resolve(standaloneDirectory, ".next/static")],
];

for (const [source, destination] of assets) {
  if (!existsSync(source)) {
    throw new Error(`Required standalone asset directory is missing: ${source}`);
  }

  mkdirSync(dirname(destination), { recursive: true });
  cpSync(source, destination, { recursive: true, force: true });
}
