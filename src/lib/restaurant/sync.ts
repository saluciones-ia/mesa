import { createServerFn } from "@tanstack/react-start";
import type { AdminAccount, Book } from "@/lib/restaurant/model";
import type { MesaWire } from "@/lib/restaurant/sync-merge";

export type MesaPush = { base: number; books: Book[]; admins: AdminAccount[] };

export const pullMesa = createServerFn({ method: "GET" }).handler(async (): Promise<MesaWire> => {
  const { readMesa } = await import("./sync.server");
  return readMesa();
});

export const pushMesa = createServerFn({ method: "POST" })
  .validator((input: MesaPush) => {
    if (!input || !Array.isArray(input.books) || !Array.isArray(input.admins)) {
      throw new Error("Estado inválido");
    }
    return input;
  })
  .handler(async ({ data }) => {
    const { writeMesa } = await import("./sync.server");
    return writeMesa(data);
  });
