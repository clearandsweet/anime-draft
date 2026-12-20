import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";

// The file backend is for local, single-process development. Queue complete
// read-modify-write operations, including index updates, across route handlers.
let tail = Promise.resolve();

export function serializeWrites<Args extends unknown[], Result>(
  operation: (...args: Args) => Promise<Result>
) {
  return (...args: Args) => {
    const next = tail.then(() => operation(...args));
    tail = next.then(() => undefined, () => undefined);
    return next;
  };
}

export async function writeJson(path: string, data: unknown) {
  const temp = path + "." + randomUUID() + ".tmp";
  try {
    await fs.writeFile(temp, JSON.stringify(data), "utf8");
    await fs.rename(temp, path);
  } finally {
    await fs.rm(temp, { force: true });
  }
}
