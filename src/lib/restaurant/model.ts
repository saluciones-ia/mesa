export const CATEGORIES = ["entradas", "fuertes", "bebidas", "postres"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  entradas: "Entradas",
  fuertes: "Fuertes",
  bebidas: "Bebidas",
  postres: "Postres",
};

export type Zone = "salon" | "terraza" | "barra";

export const ZONES: { id: Zone; label: string }[] = [
  { id: "salon", label: "Salón" },
  { id: "terraza", label: "Terraza" },
  { id: "barra", label: "Barra" },
];

export const ZONE_LABEL: Record<Zone, string> = {
  salon: "Salón",
  terraza: "Terraza",
  barra: "Barra",
};

export type TableStatus = "libre" | "ocupada" | "cuenta";
export type TicketStatus = "nuevo" | "preparando" | "listo" | "entregado" | "anulado";
export type PayMethod = "transferencia" | "tarjeta" | "efectivo";
export type CallReason = "agua" | "cubiertos" | "cuenta" | "ayuda";

export const STATUS_LABEL: Record<TableStatus, string> = {
  libre: "Libre",
  ocupada: "Ocupada",
  cuenta: "Pide cuenta",
};

export const TICKET_LABEL: Record<TicketStatus, string> = {
  nuevo: "Nueva",
  preparando: "En fuego",
  listo: "Para servir",
  entregado: "En mesa",
  anulado: "Anulada",
};

export const METHOD_LABEL: Record<PayMethod, string> = {
  transferencia: "Transferencia",
  tarjeta: "Tarjeta",
  efectivo: "Efectivo",
};

export const CALL_LABEL: Record<CallReason, string> = {
  agua: "Agua",
  cubiertos: "Cubiertos",
  cuenta: "La cuenta",
  ayuda: "Ayuda",
};

export type MenuItem = {
  id: string;
  name: string;
  detail: string;
  price: number;
  category: Category;
  available: boolean;
};

export type DiningTable = {
  id: string;
  seats: number;
  zone: Zone;
  guests: number;
  status: TableStatus;
  serviceId: string;
};

export type Line = {
  key: string;
  itemId: string;
  name: string;
  price: number;
  qty: number;
  note: string;
  category: Category;
};

export type Ticket = {
  id: string;
  tableId: string;
  serviceId: string;
  lines: Line[];
  status: TicketStatus;
  createdAt: number;
};

export type WaiterCall = {
  id: string;
  tableId: string;
  serviceId: string;
  reason: CallReason;
  createdAt: number;
  open: boolean;
};

export type CategorySplit = Record<Category, number>;

export type Payment = {
  id: string;
  tableId: string;
  serviceId: string;
  amount: number;
  tip: number;
  method: PayMethod;
  createdAt: number;
  byCategory: CategorySplit;
};

export type MesaData = {
  menu: MenuItem[];
  tables: DiningTable[];
  tickets: Ticket[];
  calls: WaiterCall[];
  payments: Payment[];
  drafts: Record<string, Line[]>;
};

export type StaffRole = "dueno" | "mesero" | "cajera" | "cocinero";

export type Staff = {
  id: string;
  name: string;
  role: StaffRole;
  username: string;
  email: string;
  password: string;
};

export type AdminAccount = {
  id: string;
  name: string;
  username: string;
  email: string;
  password: string;
};

export type Ingredient = {
  id: string;
  name: string;
  unit: string;
  stock: number;
  min: number;
};

export type Recipe = {
  itemId: string;
  ingredientId: string;
  qty: number;
};

export type PurchaseLine = {
  ingredientId: string;
  name: string;
  qty: number;
  unit: string;
  cost: number;
};

export type Purchase = {
  id: string;
  supplier: string;
  note: string;
  image?: string;
  createdAt: number;
  lines: PurchaseLine[];
};

export type BusinessStatus = "activo" | "suspendido";

export type Book = MesaData & {
  id: string;
  name: string;
  city: string;
  status: BusinessStatus;
  suspendNote: string;
  clabe: string;
  bank: string;
  holder: string;
  ingredients: Ingredient[];
  recipes: Recipe[];
  purchases: Purchase[];
  staff: Staff[];
};

export const ROLE_LABEL: Record<StaffRole, string> = {
  dueno: "Dueño",
  mesero: "Mesero",
  cajera: "Cajera",
  cocinero: "Cocinero",
};

export function emptySplit(): CategorySplit {
  return { entradas: 0, fuertes: 0, bebidas: 0, postres: 0 };
}

export function mxn(amount: number) {
  const sign = amount < 0 ? "-" : "";
  const body = Math.abs(Math.round(amount))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}$${body}`;
}

export function mesaLabel(id: string) {
  return id.padStart(2, "0");
}

export function lineTotal(lines: Line[]) {
  return lines.reduce((sum, line) => sum + line.price * line.qty, 0);
}

export function ago(ts: number, now = Date.now()) {
  const minutes = Math.round((now - ts) / 60000);
  if (minutes <= 0) return "ahora";
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;
  return `hace ${Math.round(hours / 24)} d`;
}

let seq = 0;
export function nid(prefix: string) {
  seq += 1;
  return `${prefix}-${Date.now().toString(36)}-${seq.toString(36)}`;
}

export function tableOf(data: MesaData, tableId: string) {
  return data.tables.find((table) => table.id === tableId);
}

export function serviceTickets(data: MesaData, table: DiningTable) {
  return data.tickets.filter(
    (ticket) => ticket.tableId === table.id && ticket.serviceId === table.serviceId,
  );
}

export function grossByCategory(data: MesaData, table: DiningTable) {
  const split = emptySplit();
  for (const ticket of serviceTickets(data, table)) {
    if (ticket.status === "anulado") continue;
    for (const line of ticket.lines) split[line.category] += line.price * line.qty;
  }
  return split;
}

export function paidByCategory(data: MesaData, table: DiningTable) {
  const split = emptySplit();
  for (const payment of data.payments) {
    if (payment.tableId !== table.id || payment.serviceId !== table.serviceId) continue;
    for (const category of CATEGORIES) split[category] += payment.byCategory[category];
  }
  return split;
}

export function dueByCategory(data: MesaData, table: DiningTable) {
  const gross = grossByCategory(data, table);
  const paid = paidByCategory(data, table);
  const due = emptySplit();
  for (const category of CATEGORIES) due[category] = Math.max(0, gross[category] - paid[category]);
  return due;
}

export function splitSum(split: CategorySplit) {
  return CATEGORIES.reduce((sum, category) => sum + split[category], 0);
}

export function allocate(due: CategorySplit, amount: number) {
  const out = emptySplit();
  let left = amount;
  for (const category of CATEGORIES) {
    if (left <= 0) break;
    const take = Math.min(due[category], left);
    out[category] = take;
    left -= take;
  }
  if (left > 0) out.fuertes += left;
  return out;
}

export function activeTickets(data: MesaData) {
  const serviceOf = new Map(data.tables.map((table) => [table.id, table.serviceId]));
  return data.tickets.filter((ticket) => {
    if (serviceOf.get(ticket.tableId) !== ticket.serviceId) return false;
    return ticket.status === "nuevo" || ticket.status === "preparando" || ticket.status === "listo";
  });
}

export type HourBar = { label: string; total: number };

export function hourBars(payments: Payment[], now = Date.now()): HourBar[] {
  const cursor = new Date(now);
  cursor.setMinutes(0, 0, 0);
  cursor.setHours(cursor.getHours() - 7);
  const bars: { label: string; total: number; start: number; end: number }[] = [];
  for (let index = 0; index < 8; index += 1) {
    const start = cursor.getTime();
    bars.push({
      label: String(cursor.getHours()).padStart(2, "0"),
      total: 0,
      start,
      end: start + 3_600_000,
    });
    cursor.setHours(cursor.getHours() + 1);
  }
  for (const payment of payments) {
    const bar = bars.find((entry) => payment.createdAt >= entry.start && payment.createdAt < entry.end);
    if (bar) bar.total += payment.amount + payment.tip;
  }
  return bars.map(({ label, total }) => ({ label, total }));
}

export function startOfLocalDay(now = Date.now()) {
  const date = new Date(now);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

export function qtyLabel(value: number) {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}
