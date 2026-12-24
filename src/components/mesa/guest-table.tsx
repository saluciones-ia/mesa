import { useEffect, useRef, useState } from "react";
import { Bell, Minus, Plus } from "lucide-react";
import { Ago } from "@/components/mesa/ago";
import { TableMark } from "@/components/mesa/mark";
import { Button, Segmented, Sheet } from "@/components/mesa/ui";
import { cn } from "@/lib/cn";
import {
  CALL_LABEL,
  CATEGORIES,
  CATEGORY_LABEL,
  dueByCategory,
  lineTotal,
  mesaLabel,
  METHOD_LABEL,
  mxn,
  splitSum,
  TICKET_LABEL,
  ZONE_LABEL,
  type CallReason,
  type Category,
  type MenuItem,
  type Payment,
  type Ticket,
} from "@/lib/restaurant/model";
import { EMPTY_LINES, useMesa } from "@/lib/restaurant/store";

const CALLS: CallReason[] = ["agua", "cubiertos", "cuenta", "ayuda"];
const TIPS = [
  { rate: 0, label: "Sin propina" },
  { rate: 0.1, label: "10%" },
  { rate: 0.15, label: "15%" },
  { rate: 0.2, label: "20%" },
];

export function GuestTable({ businessId, tableId }: { businessId: string; tableId: string }) {
  const book = useMesa((state) => state.books.find((entry) => entry.id === businessId));
  const draft = useMesa((state) => state.books.find((entry) => entry.id === businessId)?.drafts[tableId] ?? EMPTY_LINES);

  const [tab, setTab] = useState<"carta" | "comanda" | "cuenta">("carta");
  const [filter, setFilter] = useState<"todo" | Category>("todo");
  const [dish, setDish] = useState<MenuItem | null>(null);
  const [callOpen, setCallOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [receipt, setReceipt] = useState<Payment | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<number | null>(null);

  function ping(message: string) {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2200);
  }

  if (!book) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <h1 className="font-display text-4xl">Mesa no encontrada</h1>
        <p className="mt-3 text-muted">Este código no corresponde a un negocio activo.</p>
      </main>
    );
  }

  if (book.status !== "activo") {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <p className="text-sm text-muted">{book.name}</p>
        <h1 className="mt-2 font-display text-4xl">Servicio suspendido</h1>
        <p className="mt-3 text-muted">{book.suspendNote || "Este negocio no está recibiendo pedidos."}</p>
      </main>
    );
  }

  const table = book.tables.find((entry) => entry.id === tableId);
  if (!table) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <h1 className="font-display text-4xl">Mesa no encontrada</h1>
        <p className="mt-3 text-muted">{book.name} no tiene esta mesa.</p>
      </main>
    );
  }

  const serviceTickets = book.tickets.filter(
    (ticket) => ticket.tableId === table.id && ticket.serviceId === table.serviceId && ticket.status !== "anulado",
  );
  const servicePayments = book.payments.filter(
    (payment) => payment.tableId === table.id && payment.serviceId === table.serviceId,
  );
  const dueSplit = dueByCategory(book, table);
  const due = splitSum(dueSplit);
  const paid = servicePayments.reduce((sum, payment) => sum + payment.amount, 0);
  const subtotal = due + paid;
  const seated = table.status !== "libre";

  return (
    <div className={cn("min-h-dvh", seated && "has-dock", seated && draft.length > 0 && tab === "carta" && "has-draft")}>
      <header className="sticky top-0 z-20 border-b border-line bg-bg">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div>
            <p className="text-sm text-muted">{book.name}</p>
            <p className="font-display text-2xl leading-none">Mesa {mesaLabel(table.id)}</p>
          </div>
          {seated ? (
            <button
              type="button"
              className="press inline-flex h-11 items-center gap-2 rounded-md border border-line px-3 text-sm"
              onClick={() => setCallOpen(true)}
            >
              <Bell className="size-4" />
              Mesero
            </button>
          ) : (
            <span className="text-sm text-muted">{ZONE_LABEL[table.zone]}</span>
          )}
        </div>
        {seated ? (
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 pb-3">
            <p className="text-sm text-muted">{ZONE_LABEL[table.zone]} · comensales</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="press grid size-11 place-items-center rounded-md border border-line"
                aria-label="Menos comensales"
                onClick={() => useMesa.getState().setGuests(book.id, table.id, table.guests - 1)}
              >
                <Minus className="size-4" />
              </button>
              <span className="w-8 text-center tabular-nums">{table.guests}</span>
              <button
                type="button"
                className="press grid size-11 place-items-center rounded-md border border-line"
                aria-label="Más comensales"
                onClick={() => useMesa.getState().setGuests(book.id, table.id, table.guests + 1)}
              >
                <Plus className="size-4" />
              </button>
            </div>
          </div>
        ) : null}
      </header>

      <div className="mx-auto grid max-w-6xl md:grid-cols-[minmax(0,1fr)_22rem] md:gap-6 md:px-4">
        <div className="min-w-0">
          {!seated ? (
            <SeatGate
              businessId={book.id}
              tableId={table.id}
              seats={table.seats}
              receipt={receipt}
              onSeated={() => setReceipt(null)}
            />
          ) : (
            <>
              <div className={cn(tab !== "carta" && "hidden md:block")}>
                <MenuList menu={book.menu} filter={filter} onFilter={setFilter} onPick={setDish} />
              </div>
              <div className={cn("px-4 py-4", tab !== "comanda" && "hidden", "md:hidden")}>
                <Comanda
                  draft={draft}
                  tickets={serviceTickets}
                  onSent={() => {
                    if (useMesa.getState().sendOrder(book.id, table.id)) ping("Comanda enviada a cocina");
                  }}
                  onQty={(key, qty) => useMesa.getState().setDraftQty(book.id, table.id, key, qty)}
                />
              </div>
              <div className={cn("px-4 py-4", tab !== "cuenta" && "hidden", "md:hidden")}>
                <Bill
                  tickets={serviceTickets}
                  payments={servicePayments}
                  subtotal={subtotal}
                  paid={paid}
                  due={due}
                  asked={table.status === "cuenta"}
                  onBill={() => {
                    useMesa.getState().requestBill(book.id, table.id);
                    ping("Caja y mesero ya tienen la cuenta");
                  }}
                  onPay={() => setPayOpen(true)}
                />
              </div>
            </>
          )}
        </div>

        {seated ? (
          <aside className="hidden px-4 py-4 md:block">
            <div className="sticky top-24 space-y-4">
              <section className="rounded-xl border border-line bg-surface p-4">
                <h2 className="font-display text-2xl">Comanda</h2>
                <div className="mt-3">
                  <Comanda
                    draft={draft}
                    tickets={serviceTickets}
                    onSent={() => {
                      if (useMesa.getState().sendOrder(book.id, table.id)) ping("Comanda enviada a cocina");
                    }}
                    onQty={(key, qty) => useMesa.getState().setDraftQty(book.id, table.id, key, qty)}
                  />
                </div>
              </section>
              <section className="rounded-xl border border-line bg-surface p-4">
                <h2 className="font-display text-2xl">Cuenta</h2>
                <div className="mt-3">
                  <Bill
                    tickets={serviceTickets}
                    payments={servicePayments}
                    subtotal={subtotal}
                    paid={paid}
                    due={due}
                    asked={table.status === "cuenta"}
                    onBill={() => {
                      useMesa.getState().requestBill(book.id, table.id);
                      ping("Caja y mesero ya tienen la cuenta");
                    }}
                    onPay={() => setPayOpen(true)}
                  />
                </div>
              </section>
            </div>
          </aside>
        ) : null}
      </div>

      {seated ? (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg md:hidden">
          <div className="grid grid-cols-3">
            {(
              [
                ["carta", "Carta"],
                ["comanda", "Comanda"],
                ["cuenta", "Cuenta"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={cn("h-16 text-sm font-medium", tab === value ? "text-fg" : "text-faint")}
                onClick={() => setTab(value)}
              >
                {label}
                {value === "comanda" && draft.length > 0 ? (
                  <span className="ml-2 tabular-nums text-muted">
                    {draft.reduce((sum, line) => sum + line.qty, 0)}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        </nav>
      ) : null}

      {seated && draft.length > 0 && tab === "carta" ? (
        <div className="above-dock fixed inset-x-0 z-30 px-4 md:hidden">
          <button
            type="button"
            className="press flex h-12 w-full items-center justify-between rounded-md bg-bone px-4 text-sm font-medium text-ink"
            onClick={() => setTab("comanda")}
          >
            <span>Ver comanda</span>
            <span className="tabular-nums">{mxn(lineTotal(draft))}</span>
          </button>
        </div>
      ) : null}

      <DishSheet
        dish={dish}
        onClose={() => setDish(null)}
        onAdd={(item, qty, note) => {
          useMesa.getState().addDraft(book.id, table.id, item, qty, note);
          setDish(null);
          ping("Añadido a la comanda");
        }}
      />

      <Sheet open={callOpen} title="Llamar al mesero" onClose={() => setCallOpen(false)}>
        <h2 className="font-display text-3xl">Llamar al mesero</h2>
        <p className="mt-2 text-sm text-muted">También le llega a caja si pides la cuenta.</p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          {CALLS.map((reason) => (
            <Button
              key={reason}
              variant="line"
              onClick={() => {
                if (reason === "cuenta") useMesa.getState().requestBill(book.id, table.id);
                else useMesa.getState().callWaiter(book.id, table.id, reason);
                setCallOpen(false);
                ping(reason === "cuenta" ? "Cuenta pedida" : "Aviso enviado");
              }}
            >
              {CALL_LABEL[reason]}
            </Button>
          ))}
        </div>
      </Sheet>

      <PaySheet
        open={payOpen}
        due={due}
        clabe={book.clabe}
        bank={book.bank}
        holder={book.holder}
        concept={`MESA ${mesaLabel(table.id)}`}
        onClose={() => setPayOpen(false)}
        onPay={(amount, tipRate) => {
          const payment = useMesa.getState().pay(book.id, table.id, "transferencia", amount, tipRate);
          if (!payment) {
            ping("No se pudo registrar la transferencia");
            return;
          }
          setReceipt(payment);
          setPayOpen(false);
          setTab("cuenta");
          ping("Transferencia registrada");
        }}
      />

      {toast ? (
        <p
          role="status"
          className="above-dock fixed left-1/2 z-50 -translate-x-1/2 rounded-md bg-bone px-4 py-2 text-sm text-ink md:bottom-8"
        >
          {toast}
        </p>
      ) : null}
    </div>
  );
}

function SeatGate({
  businessId,
  tableId,
  seats,
  receipt,
  onSeated,
}: {
  businessId: string;
  tableId: string;
  seats: number;
  receipt: Payment | null;
  onSeated: () => void;
}) {
  const [guests, setGuests] = useState(Math.min(2, seats));
  return (
    <div className="mx-auto max-w-lg px-4 py-8">
      {receipt ? <ReceiptCard payment={receipt} /> : null}
      <div className="mt-6 flex items-center gap-4">
        <TableMark id={`${businessId}-${tableId}`} className="w-24 rounded-sm" />
        <div>
          <p className="text-sm text-muted">Mesa libre</p>
          <h1 className="font-display text-4xl">Mesa {mesaLabel(tableId)}</h1>
        </div>
      </div>
      <p className="mt-6 text-muted">¿Cuántos se sientan?</p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {Array.from({ length: seats }, (_, index) => index + 1).map((count) => (
          <button
            key={count}
            type="button"
            className={cn(
              "press h-12 rounded-md border text-sm font-medium tabular-nums",
              guests === count ? "border-bone bg-bone text-ink" : "border-line text-fg",
            )}
            onClick={() => setGuests(count)}
          >
            {count}
          </button>
        ))}
      </div>
      <Button
        className="mt-4 w-full"
        onClick={() => {
          useMesa.getState().seat(businessId, tableId, guests);
          onSeated();
        }}
      >
        Sentarnos
      </Button>
      <p className="mt-4 text-sm text-muted">Desde esta página pides, llamas al mesero y pagas. No hay app que instalar.</p>
    </div>
  );
}

function ReceiptCard({ payment }: { payment: Payment }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <p className="text-sm text-muted">Cuenta saldada</p>
      <h2 className="mt-1 font-display text-3xl">Gracias</h2>
      <p className="mt-3 text-sm">
        {METHOD_LABEL[payment.method]} · <span className="tabular-nums">{mxn(payment.amount)}</span>
        {payment.tip > 0 ? (
          <span className="text-muted">
            {" "}
            + propina <span className="tabular-nums">{mxn(payment.tip)}</span>
          </span>
        ) : null}
      </p>
      <p className="mt-2 text-sm text-muted">Simulación. No hubo cargo real.</p>
    </section>
  );
}

function MenuList({
  menu,
  filter,
  onFilter,
  onPick,
}: {
  menu: MenuItem[];
  filter: "todo" | Category;
  onFilter: (value: "todo" | Category) => void;
  onPick: (item: MenuItem) => void;
}) {
  const chips: { value: "todo" | Category; label: string }[] = [
    { value: "todo", label: "Todo" },
    ...CATEGORIES.map((category) => ({ value: category, label: CATEGORY_LABEL[category] })),
  ];
  const visible = menu.filter((item) => filter === "todo" || item.category === filter);
  const groups = CATEGORIES.filter((category) => visible.some((item) => item.category === category));
  return (
    <div>
      <div className="scroll-x flex gap-2 px-4 py-3">
        {chips.map((chip) => (
          <button
            key={chip.value}
            type="button"
            className={cn(
              "press h-10 shrink-0 rounded-full px-4 text-sm",
              filter === chip.value ? "bg-bone text-ink" : "border border-line text-muted",
            )}
            onClick={() => onFilter(chip.value)}
          >
            {chip.label}
          </button>
        ))}
      </div>
      <div className="px-4 pb-6">
        {groups.map((category) => (
          <section key={category} className="mt-2">
            <h2 className="pt-4 text-sm font-medium text-muted">{CATEGORY_LABEL[category]}</h2>
            <ul>
              {visible
                .filter((item) => item.category === category)
                .map((item) => (
                  <li key={item.id} className="border-b border-line">
                    <button
                      type="button"
                      disabled={!item.available}
                      onClick={() => onPick(item)}
                      className="flex w-full items-start justify-between gap-4 py-4 text-left disabled:opacity-45"
                    >
                      <span className="min-w-0">
                        <span className="block font-display text-2xl">{item.name}</span>
                        <span className="mt-1 block text-sm text-muted">{item.detail}</span>
                      </span>
                      <span className="shrink-0 pt-1 text-sm tabular-nums text-muted">
                        {item.available ? mxn(item.price) : "Agotado"}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

function Comanda({
  draft,
  tickets,
  onSent,
  onQty,
}: {
  draft: typeof EMPTY_LINES;
  tickets: Ticket[];
  onSent: () => void;
  onQty: (key: string, qty: number) => void;
}) {
  return (
    <div className="space-y-4">
      {draft.length === 0 ? (
        <p className="text-sm text-muted">Nada pendiente de enviar.</p>
      ) : (
        <ul className="space-y-3">
          {draft.map((line) => (
            <li key={line.key} className="flex items-center justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-sm">{line.name}</span>
                {line.note ? <span className="block text-sm text-muted">{line.note}</span> : null}
              </span>
              <span className="flex items-center gap-2">
                <button
                  type="button"
                  className="press grid size-11 place-items-center rounded-md border border-line"
                  aria-label={`Quitar ${line.name}`}
                  onClick={() => onQty(line.key, line.qty - 1)}
                >
                  <Minus className="size-4" />
                </button>
                <span className="w-5 text-center tabular-nums">{line.qty}</span>
                <button
                  type="button"
                  className="press grid size-11 place-items-center rounded-md border border-line"
                  aria-label={`Agregar ${line.name}`}
                  onClick={() => onQty(line.key, line.qty + 1)}
                >
                  <Plus className="size-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">Por enviar</span>
        <span className="tabular-nums">{mxn(lineTotal(draft))}</span>
      </div>
      <Button className="w-full" disabled={draft.length === 0} onClick={onSent}>
        Enviar a cocina
      </Button>
      {tickets.length > 0 ? (
        <ul className="space-y-3 border-t border-line pt-4">
          {tickets.map((ticket) => (
            <li key={ticket.id}>
              <p className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-muted">{TICKET_LABEL[ticket.status]}</span>
                <Ago ts={ticket.createdAt} />
              </p>
              <ul className="mt-1">
                {ticket.lines.map((line) => (
                  <li key={line.key} className="flex justify-between gap-3 text-sm">
                    <span>
                      {line.qty} {line.name}
                      {line.note ? <span className="text-muted"> · {line.note}</span> : null}
                    </span>
                    <span className="tabular-nums text-muted">{mxn(line.price * line.qty)}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Bill({
  tickets,
  payments,
  subtotal,
  paid,
  due,
  asked,
  onBill,
  onPay,
}: {
  tickets: Ticket[];
  payments: Payment[];
  subtotal: number;
  paid: number;
  due: number;
  asked: boolean;
  onBill: () => void;
  onPay: () => void;
}) {
  const lines = tickets.flatMap((ticket) => ticket.lines.map((line) => ({ ...line, ticketId: ticket.id })));
  return (
    <div className="space-y-4">
      {lines.length === 0 ? (
        <p className="text-sm text-muted">Aún no hay consumo en esta mesa.</p>
      ) : (
        <ul className="space-y-2">
          {lines.map((line) => (
            <li key={`${line.ticketId}-${line.key}`} className="flex justify-between gap-3 text-sm">
              <span>
                {line.qty} {line.name}
              </span>
              <span className="tabular-nums">{mxn(line.price * line.qty)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="space-y-1 border-t border-line pt-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Consumo</dt>
          <dd className="tabular-nums">{mxn(subtotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Pagado</dt>
          <dd className="tabular-nums">{mxn(paid)}</dd>
        </div>
        <div className="flex justify-between text-base">
          <dt>Saldo</dt>
          <dd className="tabular-nums">{mxn(due)}</dd>
        </div>
      </dl>
      {payments.length > 0 ? (
        <ul className="space-y-1 text-sm text-muted">
          {payments.map((payment) => (
            <li key={payment.id} className="flex justify-between gap-3">
              <span>{METHOD_LABEL[payment.method]}</span>
              <span className="tabular-nums">{mxn(payment.amount)}</span>
            </li>
          ))}
        </ul>
      ) : null}
      <Button variant="line" className="w-full" disabled={lines.length === 0 || asked} onClick={onBill}>
        {asked ? "Cuenta pedida" : "Pedir la cuenta"}
      </Button>
      <Button className="w-full" disabled={due <= 0} onClick={onPay}>
        Pagar por transferencia
      </Button>
    </div>
  );
}

function DishSheet({
  dish,
  onClose,
  onAdd,
}: {
  dish: MenuItem | null;
  onClose: () => void;
  onAdd: (item: MenuItem, qty: number, note: string) => void;
}) {
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  useEffect(() => {
    setQty(1);
    setNote("");
  }, [dish?.id]);
  return (
    <Sheet open={dish !== null} title={dish?.name ?? "Platillo"} onClose={onClose}>
      {dish ? (
        <div>
          <p className="text-sm text-muted">{CATEGORY_LABEL[dish.category]}</p>
          <h2 className="mt-1 font-display text-3xl">{dish.name}</h2>
          <p className="mt-2 text-muted">{dish.detail}</p>
          <p className="mt-3 tabular-nums">{mxn(dish.price)}</p>
          <label className="mt-4 block text-sm text-muted" htmlFor="nota">
            Nota para cocina
          </label>
          <textarea
            id="nota"
            value={note}
            maxLength={140}
            rows={2}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Término, sin cebolla, aparte"
            className="mt-2 w-full resize-none rounded-md border border-line bg-subtle px-3 py-3 text-sm text-fg outline-none placeholder:text-faint"
          />
          <div className="mt-4 flex items-center justify-between rounded-md border border-line">
            <button type="button" className="press grid size-11 place-items-center" aria-label="Menos" onClick={() => setQty((value) => Math.max(1, value - 1))}>
              <Minus className="size-4" />
            </button>
            <span className="tabular-nums">{qty}</span>
            <button type="button" className="press grid size-11 place-items-center" aria-label="Más" onClick={() => setQty((value) => Math.min(12, value + 1))}>
              <Plus className="size-4" />
            </button>
          </div>
          <Button className="mt-4 w-full" onClick={() => onAdd(dish, qty, note)}>
            Añadir · {mxn(dish.price * qty)}
          </Button>
        </div>
      ) : null}
    </Sheet>
  );
}

function PaySheet({
  open,
  due,
  clabe,
  bank,
  holder,
  concept,
  onClose,
  onPay,
}: {
  open: boolean;
  due: number;
  clabe: string;
  bank: string;
  holder: string;
  concept: string;
  onClose: () => void;
  onPay: (amount: number, tipRate: number) => void;
}) {
  const [parts, setParts] = useState(1);
  const [tipRate, setTipRate] = useState(0.1);
  const [copied, setCopied] = useState(false);
  const share = parts <= 1 ? due : Math.min(due, Math.ceil(due / parts));
  const tip = Math.round(share * tipRate);
  useEffect(() => {
    if (open) {
      setParts(1);
      setTipRate(0.1);
      setCopied(false);
    }
  }, [open]);
  return (
    <Sheet open={open} title="Transferencia" onClose={onClose}>
      <h2 className="font-display text-3xl">Transferencia</h2>
      <p className="mt-2 text-sm text-muted">Simulación. Confirmar no mueve dinero de tu banco.</p>
      <p className="mt-4 font-display text-4xl tabular-nums">{mxn(share + tip)}</p>
      <dl className="mt-4 space-y-2 text-sm">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted">CLABE</dt>
          <dd className="tabular-nums">{clabe}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Banco</dt>
          <dd>{bank}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Beneficiario</dt>
          <dd>{holder}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Concepto</dt>
          <dd>{concept}</dd>
        </div>
      </dl>
      <Button
        variant="line"
        className="mt-3 w-full"
        onClick={() => {
          void navigator.clipboard?.writeText(clabe).then(
            () => setCopied(true),
            () => setCopied(false),
          );
        }}
      >
        {copied ? "CLABE copiada" : "Copiar CLABE"}
      </Button>
      <p className="mt-4 text-sm text-muted">Dividir la cuenta</p>
      <div className="mt-2 grid grid-cols-4 gap-2">
        {[1, 2, 3, 4].map((count) => (
          <button
            key={count}
            type="button"
            className={cn(
              "press h-11 rounded-md border text-sm tabular-nums",
              parts === count ? "border-bone bg-bone text-ink" : "border-line",
            )}
            onClick={() => setParts(count)}
          >
            {count === 1 ? "Todo" : count}
          </button>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted">Propina</p>
      <div className="mt-2">
        <Segmented
          value={String(tipRate)}
          onChange={(value) => setTipRate(Number(value))}
          options={TIPS.map((option) => ({ value: String(option.rate), label: option.label }))}
        />
      </div>
      <Button className="mt-4 w-full" disabled={share <= 0} onClick={() => onPay(share, tipRate)}>
        Ya transferí
      </Button>
    </Sheet>
  );
}
