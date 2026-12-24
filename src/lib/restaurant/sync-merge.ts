import type { AdminAccount, Book, CallReason, Ingredient, Payment, Ticket, TicketStatus, WaiterCall } from "@/lib/restaurant/model";

const TICKET_RANK: Record<TicketStatus, number> = {
  nuevo: 0,
  preparando: 1,
  listo: 2,
  entregado: 3,
  anulado: 3,
};

export type MesaWire = {
  revision: number;
  books: Book[];
  admins: AdminAccount[];
};

export function emptyWire(): MesaWire {
  return { revision: 0, books: [], admins: [] };
}

function byId<T extends { id: string }>(rows: T[]) {
  return new Map(rows.map((row) => [row.id, row]));
}

function mergeTickets(server: Ticket[], incoming: Ticket[]) {
  const map = byId(server);
  for (const ticket of incoming) {
    const prev = map.get(ticket.id);
    if (!prev || TICKET_RANK[ticket.status] >= TICKET_RANK[prev.status]) map.set(ticket.id, ticket);
  }
  return [...map.values()];
}

function mergeCalls(server: WaiterCall[], incoming: WaiterCall[]) {
  const map = byId(server);
  for (const call of incoming) {
    const prev = map.get(call.id);
    if (!prev) map.set(call.id, call);
    else map.set(call.id, { ...call, open: prev.open && call.open });
  }
  return [...map.values()];
}

function mergePayments(server: Payment[], incoming: Payment[]) {
  const map = byId(server);
  for (const payment of incoming) map.set(payment.id, payment);
  return [...map.values()];
}

function mergeIngredients(server: Ingredient[], incoming: Ingredient[]) {
  const map = byId(server);
  for (const item of incoming) map.set(item.id, item);
  return [...map.values()];
}

function mergeBook(server: Book, incoming: Book): Book {
  return {
    ...incoming,
    tickets: mergeTickets(server.tickets, incoming.tickets),
    calls: mergeCalls(server.calls, incoming.calls),
    payments: mergePayments(server.payments, incoming.payments),
    ingredients: mergeIngredients(server.ingredients, incoming.ingredients),
    purchases: [...byId([...server.purchases, ...incoming.purchases]).values()],
    staff: [...byId([...server.staff, ...incoming.staff]).values()],
  };
}

export function mergeWire(server: MesaWire, incoming: { books: Book[]; admins: AdminAccount[] }): MesaWire {
  const current = byId(server.books);
  for (const book of incoming.books) {
    const prev = current.get(book.id);
    current.set(book.id, prev ? mergeBook(prev, book) : book);
  }
  const admins = byId(server.admins);
  for (const admin of incoming.admins) admins.set(admin.id, admin);
  return {
    revision: server.revision + 1,
    books: [...current.values()],
    admins: [...admins.values()],
  };
}

export function replaceWire(incoming: { books: Book[]; admins: AdminAccount[] }, revision: number): MesaWire {
  return { revision: revision + 1, books: incoming.books, admins: incoming.admins };
}

export type AlertEvent = { id: string; title: string; body: string };

const CALL_TEXT: Record<CallReason, string> = {
  agua: "pide agua",
  cubiertos: "pide cubiertos",
  cuenta: "pide la cuenta",
  ayuda: "pide ayuda",
};

export function alertsFor(book: Book, role: "mesero" | "cocinero" | "cajera"): AlertEvent[] {
  if (role === "cocinero") {
    return book.tickets
      .filter((ticket) => ticket.status === "nuevo")
      .map((ticket) => ({
        id: `ticket:${ticket.id}:nuevo`,
        title: "Nueva comanda",
        body: `Mesa ${ticket.tableId.padStart(2, "0")}`,
      }));
  }
  const calls = book.calls.filter((call) => call.open);
  if (role === "cajera") {
    return calls.map((call) => ({
      id: `call:${call.id}`,
      title: call.reason === "cuenta" ? "Piden la cuenta" : "La mesa llama",
      body: `Mesa ${call.tableId.padStart(2, "0")} ${CALL_TEXT[call.reason]}`,
    }));
  }
  const ready = book.tickets
    .filter((ticket) => ticket.status === "listo")
    .map((ticket) => ({
      id: `ticket:${ticket.id}:listo`,
      title: "Listo para llevar",
      body: `Mesa ${ticket.tableId.padStart(2, "0")}`,
    }));
  return [
    ...calls.map((call) => ({
      id: `call:${call.id}`,
      title: "Te llaman",
      body: `Mesa ${call.tableId.padStart(2, "0")} ${CALL_TEXT[call.reason]}`,
    })),
    ...ready,
  ];
}
