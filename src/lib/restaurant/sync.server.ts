import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { AdminAccount, Book } from "@/lib/restaurant/model";
import { emptyWire, mergeWire, replaceWire, type MesaWire } from "@/lib/restaurant/sync-merge";

const FILE = join(process.cwd(), ".data", "mesa.json");

let chain: Promise<unknown> = Promise.resolve();

function readNow(): MesaWire {
  try {
    const parsed = JSON.parse(readFileSync(FILE, "utf8")) as MesaWire;
    if (!parsed || !Array.isArray(parsed.books) || !Array.isArray(parsed.admins)) return emptyWire();
    return { revision: Number(parsed.revision) || 0, books: parsed.books, admins: parsed.admins };
  } catch {
    return emptyWire();
  }
}

function save(snapshot: MesaWire) {
  mkdirSync(dirname(FILE), { recursive: true });
  writeFileSync(FILE, JSON.stringify(snapshot));
}

export function readMesa(): MesaWire {
  return readNow();
}

export function writeMesa(input: { base: number; books: Book[]; admins: AdminAccount[] }): Promise<MesaWire & { merged: boolean }> {
  const run = chain.then(() => {
    const current = readNow();
    const merged = input.base !== current.revision;
    const next = merged ? mergeWire(current, input) : replaceWire(input, current.revision);
    save(next);
    return { ...next, merged };
  });
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}
