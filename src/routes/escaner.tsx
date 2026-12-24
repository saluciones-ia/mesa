import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { TableMark } from "@/components/mesa/mark";
import { mesaLabel, STATUS_LABEL, ZONES } from "@/lib/restaurant/model";
import { useMesa } from "@/lib/restaurant/store";

export const Route = createFileRoute("/escaner")({
  component: Scanner,
  head: () => ({ meta: [{ title: "Códigos · MESA" }] }),
});

function Scanner() {
  const book = useMesa((state) => state.books.find((entry) => entry.id === "norte"));
  const tables = book?.tables ?? [];

  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-5 py-6">
      <Link to="/" className="inline-flex h-11 items-center gap-2 text-sm text-muted">
        <ArrowLeft className="size-4" />
        Inicio
      </Link>
      <h1 className="mt-4 font-display text-4xl tracking-tight">Código de mesa</h1>
      <p className="mt-2 max-w-md text-muted">
        Casa Norte. Toca el código de tu mesa. Se abre en el navegador, sin instalar nada.
      </p>
      <div className="mt-8 grid gap-8">
        {ZONES.map((zone) => {
          const zoneTables = tables.filter((table) => table.zone === zone.id);
          if (zoneTables.length === 0) return null;
          return (
            <section key={zone.id}>
              <h2 className="text-sm font-medium text-muted">{zone.label}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {zoneTables.map((table) => (
                  <Link
                    key={table.id}
                    to="/mesa/$businessId/$tableId"
                    params={{ businessId: "norte", tableId: table.id }}
                    className="press rounded-xl border border-line bg-surface p-3"
                  >
                    <TableMark id={`norte-${table.id}`} className="rounded-sm" />
                    <span className="mt-3 flex items-baseline justify-between gap-2">
                      <span className="font-display text-2xl">{mesaLabel(table.id)}</span>
                      <span className="text-sm text-muted">{STATUS_LABEL[table.status]}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}
