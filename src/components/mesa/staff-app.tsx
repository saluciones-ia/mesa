import { createElement, useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, BookOpen, ChefHat, LayoutGrid, Package, QrCode, Receipt, Users } from "lucide-react";
import { Ago } from "@/components/mesa/ago";
import { TableMark } from "@/components/mesa/mark";
import { Button, Sheet, Switch } from "@/components/mesa/ui";
import { cn } from "@/lib/cn";
import {
  activeTickets,
  CALL_LABEL,
  CATEGORIES,
  CATEGORY_LABEL,
  dueByCategory,
  hourBars,
  mesaLabel,
  METHOD_LABEL,
  mxn,
  qtyLabel,
  ROLE_LABEL,
  splitSum,
  STATUS_LABEL,
  TICKET_LABEL,
  ZONE_LABEL,
  ZONES,
  type Book,
  type HourBar,
  type PayMethod,
  type StaffRole,
} from "@/lib/restaurant/model";
import { clearSession, readSession } from "@/lib/restaurant/session";
import { alertsFor } from "@/lib/restaurant/sync-merge";
import { alertPermission, enableAlerts, ping } from "@/lib/restaurant/notify";
import { useMesa } from "@/lib/restaurant/store";

type Actor = { id: string; name: string; role: StaffRole | "admin" };

function actorLabel(role: Actor["role"]) {
  return role === "admin" ? "Administrador" : ROLE_LABEL[role];
}
type OwnerPanel = "piso" | "cocina" | "llamados" | "carta" | "caja" | "codigos" | "inventario" | "equipo";
type WaiterPanel = "pedidos" | "llamados" | "mesas";
type CashierPanel = "cuentas" | "avisos";

const OWNER_NAV: { id: OwnerPanel; label: string; icon: typeof LayoutGrid }[] = [
  { id: "piso", label: "Piso", icon: LayoutGrid },
  { id: "cocina", label: "Cocina", icon: ChefHat },
  { id: "llamados", label: "Llamados", icon: Bell },
  { id: "carta", label: "Carta", icon: BookOpen },
  { id: "caja", label: "Caja", icon: Receipt },
  { id: "inventario", label: "Inventario", icon: Package },
  { id: "equipo", label: "Equipo", icon: Users },
  { id: "codigos", label: "Códigos", icon: QrCode },
];

const FIELD = "h-11 w-full rounded-md border border-line bg-subtle px-3 text-sm text-fg outline-none placeholder:text-faint";

export function StaffDoor({ businessId }: { businessId: string }) {
  const navigate = useNavigate();
  const book = useMesa((state) => state.books.find((entry) => entry.id === businessId));
  const admins = useMesa((state) => state.admins);
  const [ready, setReady] = useState(false);
  const [actor, setActor] = useState<Actor | null>(null);

  useEffect(() => {
    const session = readSession();
    if (!session) {
      void navigate({ to: "/", replace: true });
      return;
    }
    if (session.kind === "admin") {
      const admin = admins.find((entry) => entry.id === session.accountId);
      setActor(admin ? { id: admin.id, name: admin.name, role: "admin" } : null);
      setReady(true);
      if (!admin) void navigate({ to: "/", replace: true });
      return;
    }
    if (session.businessId !== businessId) {
      void navigate({ to: "/negocio/$businessId", params: { businessId: session.businessId }, replace: true });
      return;
    }
    const person = book?.staff.find((entry) => entry.id === session.accountId);
    setActor(person ? { id: person.id, name: person.name, role: person.role } : null);
    setReady(true);
    if (!person) void navigate({ to: "/", replace: true });
  }, [admins, book, businessId, navigate]);

  function leave() {
    clearSession();
    void navigate({ to: "/" });
  }

  if (!ready || !actor) return <main className="min-h-dvh bg-bg" />;

  if (!book) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <h1 className="font-display text-4xl">Negocio no encontrado</h1>
        <button type="button" className="mt-6 h-11 text-sm text-muted" onClick={leave}>
          Salir
        </button>
      </main>
    );
  }

  if (book.status !== "activo" && actor.role !== "admin") {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <p className="text-sm text-muted">{book.city}</p>
        <h1 className="mt-2 font-display text-4xl">{book.name}</h1>
        <p className="mt-3 text-muted">Suspendido. {book.suspendNote || "Falta de pago"}.</p>
        <button type="button" className="mt-6 h-11 text-sm text-muted" onClick={leave}>
          Salir
        </button>
      </main>
    );
  }

  return <RoleShell book={book} person={actor} onLock={leave} />;
}

function RoleShell({ book, person, onLock }: { book: Book; person: Actor; onLock: () => void }) {
  if (person.role === "mesero") return <WaiterApp book={book} person={person} onLock={onLock} />;
  if (person.role === "cajera") return <CashierApp book={book} person={person} onLock={onLock} />;
  if (person.role === "cocinero") return <CookApp book={book} person={person} onLock={onLock} />;
  return <OwnerApp book={book} person={person} onLock={onLock} />;
}

function isFloorRole(role: Actor["role"]): role is "mesero" | "cocinero" | "cajera" {
  return role === "mesero" || role === "cocinero" || role === "cajera";
}

function StaffAlerts({ book, role }: { book: Book; role: Actor["role"] }) {
  const watched = isFloorRole(role);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">("default");
  const seen = useRef<Set<string> | null>(null);

  useEffect(() => {
    if (!watched) return;
    setPermission(alertPermission());
    void navigator.serviceWorker?.register("/mesa-sw.js").catch(() => undefined);
  }, [watched]);

  useEffect(() => {
    if (!isFloorRole(role)) return;
    const events = alertsFor(book, role);
    if (seen.current === null) {
      seen.current = new Set(events.map((event) => event.id));
      return;
    }
    for (const event of events) {
      if (seen.current.has(event.id)) continue;
      seen.current.add(event.id);
      void ping(event.title, event.body, event.id);
    }
  }, [book, role]);

  if (!watched || permission === "granted") return null;

  return (
    <div className="mb-4 rounded-xl border border-line bg-surface p-4">
      <p className="font-medium">Avisos en este celular</p>
      <p className="mt-1 text-sm text-muted">
        {permission === "denied"
          ? "Están bloqueados. Ábrelos en los ajustes del navegador para este sitio y deja MESA abierto."
          : permission === "unsupported"
            ? "Este navegador no muestra avisos. Deja esta página abierta."
            : "Actívalos para que el celular te avise de comandas, llamados y cuentas aunque cambies de aplicación."}
      </p>
      {permission === "default" ? (
        <Button
          className="mt-3"
          onClick={() => {
            void enableAlerts().then((next) => setPermission(next));
          }}
        >
          Activar avisos
        </Button>
      ) : null}
    </div>
  );
}

function Shell({
  book,
  person,
  title,
  onLock,
  nav,
  panel,
  onPanel,
  counts,
  children,
}: {
  book: Book;
  person: Actor;
  title: string;
  onLock: () => void;
  nav: { id: string; label: string; icon: typeof LayoutGrid }[];
  panel: string;
  onPanel: (id: string) => void;
  counts: Record<string, number>;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_minmax(0,1fr)]">
      <aside className="hidden border-r border-line px-3 py-5 md:block">
        <p className="px-2 font-display text-2xl">MESA</p>
        <p className="px-2 text-sm text-muted">{book.name}</p>
        <nav className="mt-6 grid gap-1">
          {nav.map((item) => {
            const Icon = item.icon;
            const count = counts[item.id] ?? 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onPanel(item.id)}
                className={cn(
                  "press flex h-11 items-center justify-between rounded-md px-2 text-sm",
                  panel === item.id ? "bg-subtle text-fg" : "text-muted",
                )}
              >
                <span className="inline-flex items-center gap-2">
                  <Icon className="size-4" />
                  {item.label}
                </span>
                {count > 0 ? <span className="tabular-nums">{count}</span> : null}
              </button>
            );
          })}
        </nav>
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 border-b border-line bg-bg">
          <div className="flex items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="text-sm text-muted">
                {person.name} · {actorLabel(person.role)}
              </p>
              <h1 className="font-display text-2xl leading-none">{title}</h1>
            </div>
            <div className="flex items-center gap-1">
              <OwnPassword book={book} person={person} />
              <button type="button" className="press h-11 rounded-md px-3 text-sm text-muted" onClick={onLock}>
                Salir
              </button>
            </div>
          </div>
          <div className="scroll-x flex gap-2 px-4 pb-3 md:hidden">
            {nav.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  "press h-10 shrink-0 rounded-full px-4 text-sm",
                  panel === item.id ? "bg-bone text-ink" : "border border-line text-muted",
                )}
                onClick={() => onPanel(item.id)}
              >
                {item.label}
                {(counts[item.id] ?? 0) > 0 ? <span className="ml-2 tabular-nums">{counts[item.id]}</span> : null}
              </button>
            ))}
          </div>
        </header>
        <div className="px-4 py-5 md:px-6">
          <StaffAlerts book={book} role={person.role} />
          {book.status !== "activo" ? (
            <p className="mb-4 text-sm text-warn">
              Suspendido. {book.suspendNote || "Falta de pago"}. El equipo no puede operar hasta que lo reactives.
            </p>
          ) : null}
          {children}
        </div>
      </div>
    </div>
  );
}

function OwnerApp({ book, person, onLock }: { book: Book; person: Actor; onLock: () => void }) {
  const [panel, setPanel] = useState<OwnerPanel>("piso");
  const [tableId, setTableId] = useState<string | null>(null);
  const queue = activeTickets(book);
  const openCalls = book.calls.filter((call) => call.open);
  const lows = book.ingredients.filter((item) => item.stock <= item.min).length;
  const title = OWNER_NAV.find((item) => item.id === panel)?.label ?? "Piso";
  return (
    <>
      <Shell
        book={book}
        person={person}
        title={title}
        onLock={onLock}
        nav={OWNER_NAV}
        panel={panel}
        onPanel={(id) => setPanel(id as OwnerPanel)}
        counts={{ cocina: queue.length, llamados: openCalls.length, inventario: lows }}
      >
        {panel === "piso" ? <Floor book={book} onOpen={setTableId} /> : null}
        {panel === "cocina" ? <Kitchen book={book} /> : null}
        {panel === "llamados" ? <Calls book={book} /> : null}
        {panel === "carta" ? <MenuEditor book={book} /> : null}
        {panel === "caja" ? <Register book={book} /> : null}
        {panel === "codigos" ? <Codes book={book} /> : null}
        {panel === "inventario" ? <Inventory book={book} /> : null}
        {panel === "equipo" ? <Team book={book} /> : null}
      </Shell>
      <TableSheet book={book} tableId={tableId} onClose={() => setTableId(null)} />
    </>
  );
}

function WaiterApp({ book, person, onLock }: { book: Book; person: Actor; onLock: () => void }) {
  const [panel, setPanel] = useState<WaiterPanel>("pedidos");
  const ready = activeTickets(book).filter((ticket) => ticket.status === "listo");
  const calls = book.calls.filter((call) => call.open);
  const nav = [
    { id: "pedidos", label: "Pedidos", icon: ChefHat },
    { id: "llamados", label: "Llamados", icon: Bell },
    { id: "mesas", label: "Mesas", icon: LayoutGrid },
  ];
  return (
    <Shell
      book={book}
      person={person}
      title={nav.find((item) => item.id === panel)?.label ?? "Pedidos"}
      onLock={onLock}
      nav={nav}
      panel={panel}
      onPanel={(id) => setPanel(id as WaiterPanel)}
      counts={{ pedidos: ready.length, llamados: calls.length }}
    >
      {panel === "pedidos" ? <WaiterOrders book={book} /> : null}
      {panel === "llamados" ? <Calls book={book} /> : null}
      {panel === "mesas" ? <WaiterTables book={book} /> : null}
    </Shell>
  );
}

function CashierApp({ book, person, onLock }: { book: Book; person: Actor; onLock: () => void }) {
  const [panel, setPanel] = useState<CashierPanel>("cuentas");
  const calls = book.calls.filter((call) => call.open);
  const openBills = book.tables.filter((table) => splitSum(dueByCategory(book, table)) > 0);
  const nav = [
    { id: "cuentas", label: "Cuentas", icon: Receipt },
    { id: "avisos", label: "Avisos", icon: Bell },
  ];
  return (
    <Shell
      book={book}
      person={person}
      title={nav.find((item) => item.id === panel)?.label ?? "Cuentas"}
      onLock={onLock}
      nav={nav}
      panel={panel}
      onPanel={(id) => setPanel(id as CashierPanel)}
      counts={{ cuentas: openBills.length, avisos: calls.length }}
    >
      {panel === "cuentas" ? <CashierBills book={book} /> : null}
      {panel === "avisos" ? <CashierAlerts book={book} onOpenBill={() => setPanel("cuentas")} /> : null}
    </Shell>
  );
}

function Floor({ book, onOpen }: { book: Book; onOpen: (id: string) => void }) {
  return (
    <div className="space-y-8">
      {ZONES.map((zone) => {
        const tables = book.tables.filter((table) => table.zone === zone.id);
        if (tables.length === 0) return null;
        return (
          <section key={zone.id}>
            <h2 className="text-sm font-medium text-muted">{zone.label}</h2>
            <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-3">
              {tables.map((table) => {
                const due = splitSum(dueByCategory(book, table));
                const calling = book.calls.some((call) => call.open && call.tableId === table.id);
                return (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() => onOpen(table.id)}
                    className="press rounded-xl border border-line bg-surface p-4 text-left"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="font-display text-3xl">{mesaLabel(table.id)}</span>
                      {calling ? <Bell className="size-4 text-warn" /> : null}
                    </span>
                    <span className="mt-3 block text-sm text-muted">{STATUS_LABEL[table.status]}</span>
                    <span className="mt-1 flex items-baseline justify-between text-sm">
                      <span className="tabular-nums text-muted">
                        {table.status === "libre"
                        ? `${table.seats} lugares`
                        : `${table.guests} ${table.guests === 1 ? "persona" : "personas"}`}
                      </span>
                      <span className="tabular-nums">{due > 0 ? mxn(due) : ""}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

const STEPS = ["nuevo", "preparando", "listo"] as const;
const STEP_ACTION = { nuevo: "A fuego", preparando: "Listo", listo: "Entregado" } as const;

function CookApp({ book, person, onLock }: { book: Book; person: Actor; onLock: () => void }) {
  const queue = activeTickets(book);
  return (
    <Shell
      book={book}
      person={person}
      title="Cocina"
      onLock={onLock}
      nav={[{ id: "cocina", label: "Cocina", icon: ChefHat }]}
      panel="cocina"
      onPanel={() => undefined}
      counts={{ cocina: queue.length }}
    >
      <p className="mb-4 max-w-xl text-sm text-muted">
        Deja esta página abierta en la cocina. Cuando una mesa envía la comanda, suena y aparece en Nuevas.
      </p>
      <Kitchen book={book} />
    </Shell>
  );
}

function Kitchen({ book }: { book: Book }) {
  const queue = activeTickets(book);
  const banner = useComandaAlert(book);
  return (
    <div>
      {banner ? (
        <p role="status" className="mb-4 rounded-md bg-bone px-4 py-3 text-sm font-medium text-ink">
          {banner}
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-3">
      {STEPS.map((status) => {
        const column = queue.filter((ticket) => ticket.status === status);
        return (
          <section key={status}>
            <h2 className="text-sm font-medium text-muted">
              {TICKET_LABEL[status]} <span className="tabular-nums">{column.length}</span>
            </h2>
            <div className="mt-3 space-y-3">
              {column.length === 0 ? <p className="text-sm text-faint">Vacío</p> : null}
              {column.map((ticket) => (
                <article key={ticket.id} className="rounded-xl border border-line bg-surface p-4">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-display text-2xl">Mesa {mesaLabel(ticket.tableId)}</h3>
                    <Ago ts={ticket.createdAt} />
                  </div>
                  <ul className="mt-3 space-y-1 text-sm">
                    {ticket.lines.map((line) => (
                      <li key={line.key}>
                        <span className="tabular-nums">{line.qty}</span> {line.name}
                        {line.note ? <span className="block text-muted">{line.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                  <Button className="mt-4 w-full" onClick={() => useMesa.getState().advanceTicket(book.id, ticket.id)}>
                    {STEP_ACTION[status]}
                  </Button>
                </article>
              ))}
            </div>
          </section>
        );
      })}
      </div>
    </div>
  );
}

function useComandaAlert(book: Book) {
  const signature = book.tickets
    .filter((ticket) => ticket.status === "nuevo")
    .map((ticket) => ticket.id)
    .join("|");
  const seen = useRef<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    if (seen.current === null) {
      seen.current = signature;
      return;
    }
    if (seen.current === signature) return;
    const before = new Set(seen.current.split("|").filter(Boolean));
    const arrived = book.tickets.filter((ticket) => ticket.status === "nuevo" && !before.has(ticket.id));
    seen.current = signature;
    if (arrived.length === 0) return;
    const tables = arrived.map((ticket) => `Mesa ${mesaLabel(ticket.tableId)}`).join(", ");
    setBanner(arrived.length === 1 ? `Nueva comanda · ${tables}` : `${arrived.length} comandas nuevas · ${tables}`);
    beep();
    const timer = window.setTimeout(() => setBanner(null), 8000);
    return () => window.clearTimeout(timer);
  }, [book.tickets, signature]);

  return banner;
}

function beep() {
  try {
    const Context = window.AudioContext;
    if (!Context) return;
    const audio = new Context();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.04, audio.currentTime);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.18);
    osc.onended = () => void audio.close();
  } catch {
    // El aviso en pantalla sigue, aunque el navegador bloquee el sonido.
  }
}

function OwnPassword({ book, person }: { book: Book; person: Actor }) {
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="press h-11 rounded-md px-3 text-sm text-muted" onClick={() => setOpen(true)}>
        Mi clave
      </button>
      <Sheet open={open} title="Cambiar contraseña" onClose={() => setOpen(false)}>
        <h2 className="font-display text-3xl">Tu contraseña</h2>
        <form
          className="mt-4 space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            const ok =
              person.role === "admin"
                ? useMesa.getState().changeAdminPassword(person.id, current, next)
                : useMesa.getState().changeStaffPassword(book.id, person.id, current, next);
            if (!ok) {
              setError("La contraseña actual no coincide, o la nueva tiene menos de 4 caracteres.");
              return;
            }
            setCurrent("");
            setNext("");
            setError("");
            setOpen(false);
          }}
        >
          <input
            type="password"
            value={current}
            onChange={(event) => setCurrent(event.target.value)}
            placeholder="Contraseña actual"
            autoComplete="current-password"
            className={FIELD}
          />
          <input
            type="password"
            value={next}
            onChange={(event) => setNext(event.target.value)}
            placeholder="Nueva contraseña"
            autoComplete="new-password"
            className={FIELD}
          />
          {error ? <p className="text-sm text-warn">{error}</p> : null}
          <Button type="submit" className="w-full">
            Guardar
          </Button>
        </form>
      </Sheet>
    </>
  );
}

function Calls({ book }: { book: Book }) {
  const open = book.calls.filter((call) => call.open);
  return (
    <div className="mx-auto max-w-xl space-y-3">
      {open.length === 0 ? <p className="text-muted">Nadie está llamando.</p> : null}
      {open.map((call) => (
        <article key={call.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4">
          <div>
            <h2 className="font-display text-2xl">Mesa {mesaLabel(call.tableId)}</h2>
            <p className="text-sm text-muted">
              {CALL_LABEL[call.reason]} · <Ago ts={call.createdAt} />
            </p>
          </div>
          <Button onClick={() => useMesa.getState().resolveCall(book.id, call.id)}>Atendido</Button>
        </article>
      ))}
    </div>
  );
}

function WaiterOrders({ book }: { book: Book }) {
  const tickets = activeTickets(book);
  const ready = tickets.filter((ticket) => ticket.status === "listo");
  const cooking = tickets.filter((ticket) => ticket.status !== "listo");
  return (
    <div className="mx-auto max-w-xl space-y-8">
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted">Listos para llevar</h2>
        {ready.length === 0 ? <p className="text-sm text-muted">Nada esperando en la barra.</p> : null}
        {ready.map((ticket) => (
          <article key={ticket.id} className="rounded-xl border border-line bg-surface p-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-2xl">Mesa {mesaLabel(ticket.tableId)}</h3>
              <Ago ts={ticket.createdAt} />
            </div>
            <ul className="mt-3 text-sm">
              {ticket.lines.map((line) => (
                <li key={line.key}>
                  {line.qty} {line.name}
                  {line.note ? <span className="text-muted"> · {line.note}</span> : null}
                </li>
              ))}
            </ul>
            <Button className="mt-4 w-full" onClick={() => useMesa.getState().advanceTicket(book.id, ticket.id)}>
              Entregado en mesa
            </Button>
          </article>
        ))}
      </section>
      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted">En cocina</h2>
        {cooking.length === 0 ? <p className="text-sm text-muted">Cocina no tiene pendientes.</p> : null}
        {cooking.map((ticket) => (
          <article key={ticket.id} className="rounded-xl border border-line p-4">
            <p className="flex items-baseline justify-between text-sm">
              <span>Mesa {mesaLabel(ticket.tableId)}</span>
              <span className="text-muted">{TICKET_LABEL[ticket.status]}</span>
            </p>
            <p className="mt-1 text-sm text-muted">{ticket.lines.map((line) => `${line.qty} ${line.name}`).join(" · ")}</p>
          </article>
        ))}
      </section>
    </div>
  );
}

function WaiterTables({ book }: { book: Book }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {book.tables.map((table) => {
        const calling = book.calls.some((call) => call.open && call.tableId === table.id);
        return (
          <div key={table.id} className="rounded-xl border border-line bg-surface p-4">
            <p className="font-display text-3xl">{mesaLabel(table.id)}</p>
            <p className="mt-2 text-sm text-muted">{STATUS_LABEL[table.status]}</p>
            {calling ? <p className="mt-1 text-sm text-warn">Está llamando</p> : null}
          </div>
        );
      })}
    </div>
  );
}

function CashierBills({ book }: { book: Book }) {
  const [tableId, setTableId] = useState<string | null>(null);
  const rows = book.tables
    .map((table) => ({ table, due: splitSum(dueByCategory(book, table)) }))
    .filter((row) => row.due > 0 || row.table.status === "cuenta");
  return (
    <div className="mx-auto max-w-xl space-y-3">
      {rows.length === 0 ? <p className="text-muted">No hay cuentas abiertas.</p> : null}
      {rows.map(({ table, due }) => (
        <button
          key={table.id}
          type="button"
          onClick={() => setTableId(table.id)}
          className="press flex w-full items-center justify-between rounded-xl border border-line bg-surface p-4 text-left"
        >
          <span>
            <span className="block font-display text-2xl">Mesa {mesaLabel(table.id)}</span>
            <span className="text-sm text-muted">{STATUS_LABEL[table.status]}</span>
          </span>
          <span className="tabular-nums">{mxn(due)}</span>
        </button>
      ))}
      <ChargeSheet book={book} tableId={tableId} onClose={() => setTableId(null)} />
    </div>
  );
}

function CashierAlerts({ book, onOpenBill }: { book: Book; onOpenBill: () => void }) {
  const open = book.calls.filter((call) => call.open);
  return (
    <div className="mx-auto max-w-xl space-y-3">
      <p className="text-sm text-muted">Si alguien llama, también te aparece aquí. El mesero lo atiende en piso.</p>
      {open.length === 0 ? <p className="text-muted">Sin avisos.</p> : null}
      {open.map((call) => (
        <article key={call.id} className="rounded-xl border border-line bg-surface p-4">
          <h2 className="font-display text-2xl">Mesa {mesaLabel(call.tableId)}</h2>
          <p className="text-sm text-muted">
            {CALL_LABEL[call.reason]} · <Ago ts={call.createdAt} />
          </p>
          {call.reason === "cuenta" ? (
            <Button className="mt-3" variant="line" onClick={onOpenBill}>
              Ver cuentas
            </Button>
          ) : null}
        </article>
      ))}
    </div>
  );
}

function ChargeSheet({ book, tableId, onClose }: { book: Book; tableId: string | null; onClose: () => void }) {
  const table = book.tables.find((entry) => entry.id === tableId);
  const due = table ? splitSum(dueByCategory(book, table)) : 0;
  const tickets = table
    ? book.tickets.filter((ticket) => ticket.tableId === table.id && ticket.serviceId === table.serviceId && ticket.status !== "anulado")
    : [];
  function charge(method: PayMethod) {
    if (!table) return;
    useMesa.getState().pay(book.id, table.id, method, due, 0);
    onClose();
  }
  return (
    <Sheet open={table !== undefined && tableId !== null} title="Cuenta" onClose={onClose}>
      {table ? (
        <div>
          <h2 className="font-display text-3xl">Mesa {mesaLabel(table.id)}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {tickets.flatMap((ticket) =>
              ticket.lines.map((line) => (
                <li key={`${ticket.id}-${line.key}`} className="flex justify-between gap-3">
                  <span>
                    {line.qty} {line.name}
                  </span>
                  <span className="tabular-nums">{mxn(line.price * line.qty)}</span>
                </li>
              )),
            )}
          </ul>
          <p className="mt-4 flex justify-between text-base">
            <span>Saldo</span>
            <span className="tabular-nums">{mxn(due)}</span>
          </p>
          <div className="mt-4 grid gap-2">
            <Button disabled={due <= 0} onClick={() => charge("efectivo")}>
              Cobrar efectivo
            </Button>
            <Button disabled={due <= 0} variant="line" onClick={() => charge("tarjeta")}>
              Cobrar tarjeta
            </Button>
          </div>
          <p className="mt-3 text-sm text-muted">La transferencia la confirma el comensal desde su mesa.</p>
        </div>
      ) : null}
    </Sheet>
  );
}

function MenuEditor({ book }: { book: Book }) {
  return (
    <div className="mx-auto max-w-2xl space-y-8">
      {CATEGORIES.map((category) => {
        const items = book.menu.filter((item) => item.category === category);
        if (items.length === 0) return null;
        return (
          <section key={category}>
            <h2 className="text-sm font-medium text-muted">{CATEGORY_LABEL[category]}</h2>
            <ul className="mt-2">
              {items.map((item) => (
                <li key={item.id} className="flex items-center gap-3 border-b border-line py-3">
                  <div className="min-w-0 flex-1">
                    <p className={cn("font-medium", !item.available && "text-faint")}>{item.name}</p>
                    <p className="text-sm text-muted">{item.available ? "En carta" : "Agotado"}</p>
                  </div>
                  <input
                    key={`${item.id}-${item.price}`}
                    aria-label={`Precio de ${item.name}`}
                    defaultValue={item.price}
                    inputMode="numeric"
                    className="h-11 w-24 rounded-md border border-line bg-subtle px-3 text-right tabular-nums text-fg outline-none"
                    onBlur={(event) => {
                      const next = Number(event.target.value);
                      if (Number.isFinite(next)) useMesa.getState().setPrice(book.id, item.id, next);
                    }}
                  />
                  <Switch
                    checked={item.available}
                    label={`${item.available ? "Agotar" : "Activar"} ${item.name}`}
                    onChange={(available) => useMesa.getState().setAvailability(book.id, item.id, available)}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

function Register({ book }: { book: Book }) {
  const [chart, setChart] = useState<ComponentType<{ data: HourBar[] }> | null>(null);
  const payments = book.payments;
  const consumption = payments.reduce((sum, payment) => sum + payment.amount, 0);
  const tips = payments.reduce((sum, payment) => sum + payment.tip, 0);
  const byCategory = CATEGORIES.map((category) => ({
    category,
    total: payments.reduce((sum, payment) => sum + payment.byCategory[category], 0),
  }));
  const byMethod = (["transferencia", "tarjeta", "efectivo"] as const).map((method) => ({
    method,
    total: payments.filter((payment) => payment.method === method).reduce((sum, payment) => sum + payment.amount, 0),
  }));
  useEffect(() => {
    let live = true;
    void import("@/components/mesa/sales-chart").then((module) => {
      if (live) setChart(() => module.SalesChart);
    });
    return () => {
      live = false;
    };
  }, []);
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Consumo" value={mxn(consumption)} />
        <Stat label="Propinas" value={mxn(tips)} />
        <Stat label="Con propina" value={mxn(consumption + tips)} />
      </div>
      <section className="rounded-xl border border-line bg-surface p-4">
        <h2 className="text-sm font-medium text-muted">Últimas horas</h2>
        <div className="mt-3">{chart ? createElement(chart, { data: hourBars(payments) }) : <div className="h-44" />}</div>
      </section>
      <section className="grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-sm font-medium text-muted">Por carta</h2>
          <ul className="mt-3 space-y-2">
            {byCategory.map((row) => (
              <li key={row.category} className="flex justify-between text-sm">
                <span className="text-muted">{CATEGORY_LABEL[row.category]}</span>
                <span className="tabular-nums">{mxn(row.total)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="text-sm font-medium text-muted">Por forma de pago</h2>
          <ul className="mt-3 space-y-2">
            {byMethod.map((row) => (
              <li key={row.method} className="flex justify-between text-sm">
                <span className="text-muted">{METHOD_LABEL[row.method]}</span>
                <span className="tabular-nums">{mxn(row.total)}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-2 font-display text-3xl tabular-nums">{value}</p>
    </div>
  );
}

function Codes({ book }: { book: Book }) {
  return (
    <div>
      <p className="max-w-lg text-muted">
        Cada mesa abre una página. El comensal no descarga nada: entra, pide, llama y paga por transferencia.
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {book.tables.map((table) => (
          <Link
            key={table.id}
            to="/mesa/$businessId/$tableId"
            params={{ businessId: book.id, tableId: table.id }}
            className="press rounded-xl border border-line bg-surface p-3"
          >
            <TableMark id={`${book.id}-${table.id}`} className="rounded-sm" />
            <span className="mt-3 block font-display text-2xl">{mesaLabel(table.id)}</span>
            <span className="text-sm text-muted">{ZONE_LABEL[table.zone]}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function Inventory({ book }: { book: Book }) {
  const [open, setOpen] = useState(false);
  const [usesId, setUsesId] = useState<string | null>(null);
  const ingredient = book.ingredients.find((item) => item.id === usesId) ?? null;
  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-end justify-between gap-3">
        <p className="max-w-md text-sm text-muted">
          El ticket de compra suma al inventario. Cada comanda descuenta lo que la receta marca.
        </p>
        <Button onClick={() => setOpen(true)}>Subir ticket</Button>
      </div>
      <ul className="mt-6">
        {book.ingredients.length === 0 ? <li className="text-sm text-muted">Aún no hay insumos. Sube un ticket.</li> : null}
        {book.ingredients.map((item) => {
          const low = item.stock <= item.min;
          return (
            <li key={item.id} className="flex items-center justify-between gap-3 border-b border-line py-3">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className={cn("text-sm", low ? "text-warn" : "text-muted")}>
                  {qtyLabel(item.stock)} {item.unit}
                  {low ? " · bajo" : ""}
                </p>
              </div>
              <button type="button" className="press h-11 rounded-md px-3 text-sm text-muted" onClick={() => setUsesId(item.id)}>
                Receta
              </button>
            </li>
          );
        })}
      </ul>
      {book.purchases.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-sm font-medium text-muted">Tickets</h2>
          <ul className="mt-3 space-y-4">
            {book.purchases.map((purchase) => (
              <li key={purchase.id} className="rounded-xl border border-line bg-surface p-4">
                <div className="flex gap-3">
                  {purchase.image ? (
                    <img src={purchase.image} alt="" className="size-16 rounded-md object-cover" />
                  ) : null}
                  <div>
                    <p className="font-medium">{purchase.supplier}</p>
                    <p className="text-sm text-muted">
                      <Ago ts={purchase.createdAt} />
                      {purchase.note ? ` · ${purchase.note}` : ""}
                    </p>
                  </div>
                </div>
                <ul className="mt-3 space-y-1 text-sm">
                  {purchase.lines.map((line) => (
                    <li key={`${purchase.id}-${line.ingredientId}`} className="flex justify-between gap-3">
                      <span>
                        {qtyLabel(line.qty)} {line.unit} {line.name}
                      </span>
                      <span className="tabular-nums text-muted">{mxn(line.cost)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <PurchaseSheet book={book} open={open} onClose={() => setOpen(false)} />
      <Sheet open={ingredient !== null} title="Receta" onClose={() => setUsesId(null)}>
        {ingredient ? (
          <div>
            <h2 className="font-display text-3xl">{ingredient.name}</h2>
            <p className="mt-2 text-sm text-muted">Cuánto se descuenta por platillo pedido.</p>
            <ul className="mt-4 space-y-3">
              {book.menu.map((item) => {
                const recipe = book.recipes.find(
                  (entry) => entry.itemId === item.id && entry.ingredientId === ingredient.id,
                );
                return (
                  <li key={item.id} className="flex items-center justify-between gap-3">
                    <span className="text-sm">{item.name}</span>
                    <span className="flex items-center gap-2">
                      <input
                        aria-label={`${ingredient.name} en ${item.name}`}
                        inputMode="decimal"
                        defaultValue={recipe?.qty ?? 0}
                        key={`${ingredient.id}-${item.id}-${recipe?.qty ?? 0}`}
                        className="h-11 w-20 rounded-md border border-line bg-subtle px-2 text-right tabular-nums outline-none"
                        onBlur={(event) => {
                          const next = Number(event.target.value);
                          if (Number.isFinite(next)) {
                            useMesa.getState().setRecipe(book.id, item.id, ingredient.id, next);
                          }
                        }}
                      />
                      <span className="w-8 text-sm text-muted">{ingredient.unit}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}
      </Sheet>
    </div>
  );
}

function PurchaseSheet({ book, open, onClose }: { book: Book; open: boolean; onClose: () => void }) {
  const [supplier, setSupplier] = useState("");
  const [note, setNote] = useState("");
  const [image, setImage] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [lines, setLines] = useState([{ ingredientId: "", name: "", unit: "kg", qty: "1", cost: "" }]);

  useEffect(() => {
    if (!open) return;
    setSupplier("");
    setNote("");
    setImage(undefined);
    setError("");
    setLines([{ ingredientId: "", name: "", unit: "kg", qty: "1", cost: "" }]);
  }, [open]);

  return (
    <Sheet open={open} title="Ticket de compra" onClose={onClose}>
      <h2 className="font-display text-3xl">Ticket de compra</h2>
      <p className="mt-2 text-sm text-muted">La foto queda de respaldo. Las partidas entran al inventario.</p>
      <label className="mt-4 block text-sm text-muted" htmlFor="proveedor">
        Proveedor
      </label>
      <input id="proveedor" value={supplier} onChange={(event) => setSupplier(event.target.value)} className={cn(FIELD, "mt-2")} />
      <label className="mt-3 block text-sm text-muted" htmlFor="foto">
        Foto del ticket
      </label>
      <input
        id="foto"
        type="file"
        accept="image/*"
        className="mt-2 block w-full text-sm text-muted"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          void shrinkImage(file).then(setImage).catch(() => setError("No se pudo leer la foto"));
        }}
      />
      {image ? <img src={image} alt="Ticket" className="mt-3 max-h-40 rounded-md object-cover" /> : null}
      <div className="mt-4 space-y-3">
        {lines.map((line, index) => (
          <div key={index} className="grid grid-cols-2 gap-2">
            <select
              aria-label="Insumo"
              value={line.ingredientId}
              className={FIELD}
              onChange={(event) => {
                const id = event.target.value;
                const found = book.ingredients.find((item) => item.id === id);
                setLines((current) =>
                  current.map((entry, i) =>
                    i === index
                      ? { ...entry, ingredientId: id, name: found?.name ?? "", unit: found?.unit ?? entry.unit }
                      : entry,
                  ),
                );
              }}
            >
              <option value="">Nuevo insumo</option>
              {book.ingredients.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
            <input
              aria-label="Nombre"
              placeholder="Nombre"
              value={line.name}
              className={FIELD}
              onChange={(event) =>
                setLines((current) => current.map((entry, i) => (i === index ? { ...entry, name: event.target.value } : entry)))
              }
            />
            <input
              aria-label="Cantidad"
              inputMode="decimal"
              placeholder="Cantidad"
              value={line.qty}
              className={FIELD}
              onChange={(event) =>
                setLines((current) => current.map((entry, i) => (i === index ? { ...entry, qty: event.target.value } : entry)))
              }
            />
            <input
              aria-label="Costo"
              inputMode="numeric"
              placeholder="Costo"
              value={line.cost}
              className={FIELD}
              onChange={(event) =>
                setLines((current) => current.map((entry, i) => (i === index ? { ...entry, cost: event.target.value } : entry)))
              }
            />
          </div>
        ))}
      </div>
      <button
        type="button"
        className="mt-3 h-11 text-sm text-muted"
        onClick={() => setLines((current) => [...current, { ingredientId: "", name: "", unit: "kg", qty: "1", cost: "" }])}
      >
        Otra partida
      </button>
      {error ? <p className="mt-2 text-sm text-warn">{error}</p> : null}
      <Button
        className="mt-4 w-full"
        onClick={() => {
          const ok = useMesa.getState().addPurchase(book.id, {
            supplier,
            note,
            image,
            lines: lines.map((line) => ({
              ingredientId: line.ingredientId || undefined,
              name: line.name,
              unit: line.unit,
              qty: Number(line.qty),
              cost: Number(line.cost || 0),
            })),
          });
          if (!ok) {
            setError("Escribe proveedor y al menos una partida.");
            return;
          }
          onClose();
        }}
      >
        Meter al inventario
      </Button>
    </Sheet>
  );
}

function Team({ book }: { book: Book }) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<StaffRole>("mesero");
  const [error, setError] = useState("");
  const [resetId, setResetId] = useState<string | null>(null);
  const [resetPassword, setResetPassword] = useState("");
  const resetPerson = book.staff.find((person) => person.id === resetId) ?? null;
  return (
    <div className="mx-auto max-w-xl">
      <p className="text-sm text-muted">
        Crea el acceso de mesero, cajera y cocinero. La clave se cambia aquí cuando haga falta.
      </p>
      <ul className="mt-4">
        {book.staff.map((person) => (
          <li key={person.id} className="flex items-center justify-between gap-3 border-b border-line py-3">
            <div>
              <p className="font-medium">{person.name}</p>
              <p className="text-sm text-muted">
                {ROLE_LABEL[person.role]} · {person.username} · {person.email}
              </p>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                className="press h-11 rounded-md px-3 text-sm text-muted"
                onClick={() => {
                  setResetPassword("");
                  setResetId(person.id);
                }}
              >
                Clave
              </button>
              <button
                type="button"
                className="press h-11 rounded-md px-3 text-sm text-muted"
                onClick={() => useMesa.getState().removeStaff(book.id, person.id)}
              >
                Quitar
              </button>
            </div>
          </li>
        ))}
      </ul>
      <form
        className="mt-6 space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const id = useMesa.getState().addStaff(book.id, { name, role, username, email, password });
          if (!id) {
            setError("Revisa nombre, usuario, correo y una contraseña de al menos 4 caracteres. No repitas un acceso.");
            return;
          }
          setName("");
          setUsername("");
          setEmail("");
          setPassword("");
          setError("");
        }}
      >
        <h2 className="text-sm font-medium text-muted">Nuevo acceso</h2>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre" className={FIELD} />
        <div className="grid grid-cols-2 gap-2">
          {(["dueno", "mesero", "cajera", "cocinero"] as const).map((option) => (
            <button
              key={option}
              type="button"
              className={cn(
                "press h-11 rounded-md border text-sm",
                role === option ? "border-bone bg-bone text-ink" : "border-line",
              )}
              onClick={() => setRole(option)}
            >
              {ROLE_LABEL[option]}
            </button>
          ))}
        </div>
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          placeholder="Usuario"
          autoComplete="off"
          className={FIELD}
        />
        <input
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="Correo"
          autoComplete="off"
          className={FIELD}
        />
        <input
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Contraseña"
          type="password"
          autoComplete="new-password"
          className={FIELD}
        />
        {error ? <p className="text-sm text-warn">{error}</p> : null}
        <Button type="submit" className="w-full">
          Agregar al equipo
        </Button>
      </form>
      <Sheet open={resetPerson !== null} title="Nueva clave" onClose={() => setResetId(null)}>
        {resetPerson ? (
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              const ok = useMesa.getState().resetStaffPassword(book.id, resetPerson.id, resetPassword);
              if (!ok) return;
              setResetId(null);
            }}
          >
            <h2 className="font-display text-3xl">Clave de {resetPerson.name}</h2>
            <p className="text-sm text-muted">La próxima vez entra con esta contraseña.</p>
            <input
              type="password"
              value={resetPassword}
              onChange={(event) => setResetPassword(event.target.value)}
              placeholder="Nueva contraseña"
              autoComplete="new-password"
              className={FIELD}
            />
            <Button type="submit" className="w-full" disabled={resetPassword.trim().length < 4}>
              Guardar clave
            </Button>
          </form>
        ) : null}
      </Sheet>
    </div>
  );
}

function TableSheet({ book, tableId, onClose }: { book: Book; tableId: string | null; onClose: () => void }) {
  const table = book.tables.find((entry) => entry.id === tableId) ?? null;
  const tickets = table
    ? book.tickets.filter((ticket) => ticket.tableId === table.id && ticket.serviceId === table.serviceId && ticket.status !== "anulado")
    : [];
  const due = table ? splitSum(dueByCategory(book, table)) : 0;
  return (
    <Sheet open={table !== null} title={table ? `Mesa ${mesaLabel(table.id)}` : "Mesa"} onClose={onClose}>
      {table ? (
        <div>
          <p className="text-sm text-muted">
            {ZONE_LABEL[table.zone]} · {STATUS_LABEL[table.status]}
          </p>
          <h2 className="mt-1 font-display text-3xl">Mesa {mesaLabel(table.id)}</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {tickets.length === 0 ? <li className="text-muted">Sin consumo en este servicio.</li> : null}
            {tickets.flatMap((ticket) =>
              ticket.lines.map((line) => (
                <li key={`${ticket.id}-${line.key}`} className="flex justify-between gap-3">
                  <span>
                    {line.qty} {line.name}
                    <span className="text-muted"> · {TICKET_LABEL[ticket.status]}</span>
                  </span>
                  <span className="tabular-nums">{mxn(line.price * line.qty)}</span>
                </li>
              )),
            )}
          </ul>
          <p className="mt-4 flex justify-between">
            <span className="text-muted">Saldo</span>
            <span className="tabular-nums">{mxn(due)}</span>
          </p>
          <div className="mt-5 grid gap-2">
            {table.status !== "libre" ? (
              <Button variant="line" onClick={() => useMesa.getState().requestBill(book.id, table.id)}>
                Marcar cuenta
              </Button>
            ) : null}
            <Button
              variant="line"
              onClick={() => {
                useMesa.getState().freeTable(book.id, table.id);
                onClose();
              }}
            >
              Liberar mesa
            </Button>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}

async function shrinkImage(file: File) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 960 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/jpeg", 0.72);
}
