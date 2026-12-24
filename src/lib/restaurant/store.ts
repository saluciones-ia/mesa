import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import {
  allocate,
  dueByCategory,
  nid,
  splitSum,
  tableOf,
  type AdminAccount,
  type Book,
  type CallReason,
  type MenuItem,
  type PayMethod,
  type Payment,
  type Purchase,
  type StaffRole,
  type Ticket,
  type TicketStatus,
} from "@/lib/restaurant/model";
import { blankBook, demoAdmins, demoBooks } from "@/lib/restaurant/seed";

const NEXT: Partial<Record<TicketStatus, TicketStatus>> = {
  nuevo: "preparando",
  preparando: "listo",
  listo: "entregado",
};

type PurchaseInput = {
  supplier: string;
  note: string;
  image?: string;
  lines: { name: string; unit: string; qty: number; cost: number; ingredientId?: string }[];
};

export type MesaActions = {
  seat: (businessId: string, tableId: string, guests: number) => void;
  setGuests: (businessId: string, tableId: string, guests: number) => void;
  addDraft: (businessId: string, tableId: string, item: MenuItem, qty: number, note: string) => void;
  setDraftQty: (businessId: string, tableId: string, key: string, qty: number) => void;
  sendOrder: (businessId: string, tableId: string) => boolean;
  advanceTicket: (businessId: string, ticketId: string) => void;
  callWaiter: (businessId: string, tableId: string, reason: CallReason) => void;
  resolveCall: (businessId: string, callId: string) => void;
  requestBill: (businessId: string, tableId: string) => void;
  pay: (
    businessId: string,
    tableId: string,
    method: PayMethod,
    amount: number,
    tipRate: number,
  ) => Payment | null;
  setAvailability: (businessId: string, itemId: string, available: boolean) => void;
  setPrice: (businessId: string, itemId: string, price: number) => void;
  freeTable: (businessId: string, tableId: string) => void;
  addPurchase: (businessId: string, input: PurchaseInput) => boolean;
  setRecipe: (businessId: string, itemId: string, ingredientId: string, qty: number) => void;
  addStaff: (
    businessId: string,
    input: { name: string; role: StaffRole; username: string; email: string; password: string },
  ) => string | null;
  removeStaff: (businessId: string, staffId: string) => void;
  resetStaffPassword: (businessId: string, staffId: string, password: string) => boolean;
  changeStaffPassword: (businessId: string, staffId: string, current: string, password: string) => boolean;
  changeAdminPassword: (adminId: string, current: string, password: string) => boolean;
  deleteBusiness: (businessId: string) => void;
  clearExamples: () => void;
  setBusinessStatus: (businessId: string, status: Book["status"], note: string) => void;
  createBusiness: (input: {
    name: string;
    city: string;
    ownerName: string;
    username: string;
    email: string;
    password: string;
  }) => { id: string } | null;
  resetDemo: () => void;
};

export type MesaState = { books: Book[]; admins: AdminAccount[] } & MesaActions;

function memoryStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> {
  if (typeof window === "undefined") {
    const mem = new Map<string, string>();
    return {
      getItem: (key) => mem.get(key) ?? null,
      setItem: (key, value) => {
        mem.set(key, value);
      },
      removeItem: (key) => {
        mem.delete(key);
      },
    };
  }
  return localStorage;
}

function clampGuests(seats: number, guests: number) {
  return Math.min(seats, Math.max(1, Math.round(guests)));
}

function mapBook(books: Book[], businessId: string, edit: (book: Book) => Book) {
  return books.map((book) => (book.id === businessId && book.status === "activo" ? edit(book) : book));
}

function deduct(book: Book, lines: Ticket["lines"]) {
  const stock = new Map(book.ingredients.map((item) => [item.id, item.stock]));
  for (const line of lines) {
    for (const recipe of book.recipes) {
      if (recipe.itemId !== line.itemId || recipe.qty <= 0) continue;
      const current = stock.get(recipe.ingredientId);
      if (current === undefined) continue;
      stock.set(recipe.ingredientId, Math.round((current - recipe.qty * line.qty) * 100) / 100);
    }
  }
  return book.ingredients.map((item) => ({ ...item, stock: stock.get(item.id) ?? item.stock }));
}

function loginTaken(
  state: { admins: AdminAccount[]; books: Book[] },
  username: string,
  email: string,
) {
  const people = [...state.admins, ...state.books.flatMap((book) => book.staff)];
  return people.some(
    (person) => person.username.toLowerCase() === username || person.email.toLowerCase() === email,
  );
}

export const useMesa = create<MesaState>()(
  persist(
    (set) => ({
      books: demoBooks(),
      admins: demoAdmins(),
      seat: (businessId, tableId, guests) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => ({
            ...book,
            tables: book.tables.map((table) =>
              table.id !== tableId
                ? table
                : {
                    ...table,
                    status: table.status === "libre" ? "ocupada" : table.status,
                    guests: clampGuests(table.seats, guests),
                  },
            ),
          })),
        })),
      setGuests: (businessId, tableId, guests) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => ({
            ...book,
            tables: book.tables.map((table) =>
              table.id === tableId && table.status !== "libre"
                ? { ...table, guests: clampGuests(table.seats, guests) }
                : table,
            ),
          })),
        })),
      addDraft: (businessId, tableId, item, qty, note) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            if (!item.available || qty <= 0) return book;
            const clean = note.trim().slice(0, 140);
            const list = [...(book.drafts[tableId] ?? [])];
            const amount = Math.min(12, qty);
            if (!clean) {
              const index = list.findIndex((line) => line.itemId === item.id && line.note === "");
              const current = list[index];
              if (current) list[index] = { ...current, qty: Math.min(12, current.qty + amount) };
              else {
                list.push({
                  key: item.id,
                  itemId: item.id,
                  name: item.name,
                  price: item.price,
                  qty: amount,
                  note: "",
                  category: item.category,
                });
              }
            } else {
              list.push({
                key: nid("ln"),
                itemId: item.id,
                name: item.name,
                price: item.price,
                qty: amount,
                note: clean,
                category: item.category,
              });
            }
            return { ...book, drafts: { ...book.drafts, [tableId]: list } };
          }),
        })),
      setDraftQty: (businessId, tableId, key, qty) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const list = book.drafts[tableId] ?? [];
            const next =
              qty <= 0
                ? list.filter((line) => line.key !== key)
                : list.map((line) => (line.key === key ? { ...line, qty: Math.min(12, qty) } : line));
            const drafts = { ...book.drafts };
            if (next.length === 0) delete drafts[tableId];
            else drafts[tableId] = next;
            return { ...book, drafts };
          }),
        })),
      sendOrder: (businessId, tableId) => {
        let sent = false;
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const table = tableOf(book, tableId);
            const draft = book.drafts[tableId] ?? [];
            if (!table || draft.length === 0) return book;
            sent = true;
            const drafts = { ...book.drafts };
            delete drafts[tableId];
            const ticket: Ticket = {
              id: nid("tkt"),
              tableId,
              serviceId: table.serviceId,
              lines: draft,
              status: "nuevo",
              createdAt: Date.now(),
            };
            return {
              ...book,
              ingredients: deduct(book, draft),
              tickets: [ticket, ...book.tickets],
              drafts,
              tables: book.tables.map((entry) =>
                entry.id !== tableId
                  ? entry
                  : {
                      ...entry,
                      status: entry.status === "libre" ? "ocupada" : entry.status,
                      guests: Math.max(1, entry.guests),
                    },
              ),
            };
          }),
        }));
        return sent;
      },
      advanceTicket: (businessId, ticketId) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => ({
            ...book,
            tickets: book.tickets.map((ticket) => {
              if (ticket.id !== ticketId) return ticket;
              const next = NEXT[ticket.status];
              return next ? { ...ticket, status: next } : ticket;
            }),
          })),
        })),
      callWaiter: (businessId, tableId, reason) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const table = tableOf(book, tableId);
            if (!table || table.status === "libre") return book;
            if (book.calls.some((call) => call.open && call.tableId === tableId && call.reason === reason)) {
              return book;
            }
            return {
              ...book,
              calls: [
                {
                  id: nid("call"),
                  tableId,
                  serviceId: table.serviceId,
                  reason,
                  createdAt: Date.now(),
                  open: true,
                },
                ...book.calls,
              ],
            };
          }),
        })),
      resolveCall: (businessId, callId) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => ({
            ...book,
            calls: book.calls.map((call) => (call.id === callId ? { ...call, open: false } : call)),
          })),
        })),
      requestBill: (businessId, tableId) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const table = tableOf(book, tableId);
            if (!table || table.status === "libre") return book;
            const exists = book.calls.some(
              (call) => call.open && call.tableId === tableId && call.reason === "cuenta",
            );
            return {
              ...book,
              tables: book.tables.map((entry) =>
                entry.id === tableId ? { ...entry, status: "cuenta" } : entry,
              ),
              calls: exists
                ? book.calls
                : [
                    {
                      id: nid("call"),
                      tableId,
                      serviceId: table.serviceId,
                      reason: "cuenta" as const,
                      createdAt: Date.now(),
                      open: true,
                    },
                    ...book.calls,
                  ],
            };
          }),
        })),
      pay: (businessId, tableId, method, amount, tipRate) => {
        let payment: Payment | null = null;
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const table = tableOf(book, tableId);
            if (!table) return book;
            const dueSplit = dueByCategory(book, table);
            const due = splitSum(dueSplit);
            const payAmount = Math.min(due, Math.max(0, Math.round(amount)));
            if (payAmount <= 0) return book;
            const tip = Math.round(payAmount * tipRate);
            payment = {
              id: nid("pay"),
              tableId,
              serviceId: table.serviceId,
              amount: payAmount,
              tip,
              method,
              createdAt: Date.now(),
              byCategory: allocate(dueSplit, payAmount),
            };
            const closed = due - payAmount <= 0;
            const drafts = { ...book.drafts };
            if (closed) delete drafts[tableId];
            return {
              ...book,
              payments: [payment as Payment, ...book.payments],
              drafts,
              tables: book.tables.map((entry) => {
                if (entry.id !== tableId) return entry;
                if (!closed) return entry;
                return { ...entry, status: "libre", guests: 0, serviceId: nid("svc") };
              }),
              calls: closed
                ? book.calls.map((call) => (call.tableId === tableId ? { ...call, open: false } : call))
                : book.calls,
              tickets: closed
                ? book.tickets.map((ticket) =>
                    ticket.tableId === tableId &&
                    ticket.serviceId === table.serviceId &&
                    ticket.status !== "entregado" &&
                    ticket.status !== "anulado"
                      ? { ...ticket, status: "entregado" }
                      : ticket,
                  )
                : book.tickets,
            };
          }),
        }));
        return payment;
      },
      setAvailability: (businessId, itemId, available) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => ({
            ...book,
            menu: book.menu.map((item) => (item.id === itemId ? { ...item, available } : item)),
          })),
        })),
      setPrice: (businessId, itemId, price) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => ({
            ...book,
            menu: book.menu.map((item) =>
              item.id === itemId
                ? { ...item, price: Math.min(9999, Math.max(0, Math.round(price))) }
                : item,
            ),
          })),
        })),
      freeTable: (businessId, tableId) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const table = tableOf(book, tableId);
            if (!table) return book;
            const drafts = { ...book.drafts };
            delete drafts[tableId];
            return {
              ...book,
              drafts,
              tables: book.tables.map((entry) =>
                entry.id === tableId
                  ? { ...entry, status: "libre", guests: 0, serviceId: nid("svc") }
                  : entry,
              ),
              calls: book.calls.map((call) =>
                call.tableId === tableId ? { ...call, open: false } : call,
              ),
              tickets: book.tickets.map((ticket) =>
                ticket.tableId === tableId &&
                ticket.serviceId === table.serviceId &&
                ticket.status !== "entregado" &&
                ticket.status !== "anulado"
                  ? { ...ticket, status: "anulado" }
                  : ticket,
              ),
            };
          }),
        })),
      addPurchase: (businessId, input) => {
        const lines = input.lines
          .map((line) => ({
            ...line,
            name: line.name.trim(),
            unit: line.unit.trim() || "pza",
            qty: Math.round(line.qty * 100) / 100,
            cost: Math.max(0, Math.round(line.cost)),
          }))
          .filter((line) => line.name && line.qty > 0);
        if (!input.supplier.trim() || lines.length === 0) return false;
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const ingredients = book.ingredients.map((item) => ({ ...item }));
            const purchaseLines = lines.map((line) => {
              let ingredient = line.ingredientId
                ? ingredients.find((item) => item.id === line.ingredientId)
                : ingredients.find((item) => item.name.toLowerCase() === line.name.toLowerCase());
              if (!ingredient) {
                ingredient = {
                  id: nid("ing"),
                  name: line.name,
                  unit: line.unit,
                  stock: 0,
                  min: 0,
                };
                ingredients.push(ingredient);
              }
              ingredient.stock = Math.round((ingredient.stock + line.qty) * 100) / 100;
              return {
                ingredientId: ingredient.id,
                name: ingredient.name,
                qty: line.qty,
                unit: ingredient.unit,
                cost: line.cost,
              };
            });
            const purchase: Purchase = {
              id: nid("buy"),
              supplier: input.supplier.trim(),
              note: input.note.trim().slice(0, 160),
              image: input.image,
              createdAt: Date.now(),
              lines: purchaseLines,
            };
            return { ...book, ingredients, purchases: [purchase, ...book.purchases] };
          }),
        }));
        return true;
      },
      setRecipe: (businessId, itemId, ingredientId, qty) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const recipes = book.recipes.filter(
              (recipe) => !(recipe.itemId === itemId && recipe.ingredientId === ingredientId),
            );
            if (qty > 0) recipes.push({ itemId, ingredientId, qty: Math.round(qty * 100) / 100 });
            return { ...book, recipes };
          }),
        })),
      addStaff: (businessId, input) => {
        const name = input.name.trim();
        const username = input.username.trim().toLowerCase();
        const email = input.email.trim().toLowerCase();
        const password = input.password;
        if (name.length < 2 || username.length < 3 || !email.includes("@") || password.length < 4) return null;
        let created: string | null = null;
        set((state) => {
          if (loginTaken(state, username, email)) return state;
          const id = nid("st");
          return {
            books: state.books.map((book) => {
              if (book.id !== businessId || book.status !== "activo") return book;
              created = id;
              return {
                ...book,
                staff: [...book.staff, { id, name, role: input.role, username, email, password }],
              };
            }),
          };
        });
        return created;
      },
      removeStaff: (businessId, staffId) =>
        set((state) => ({
          books: mapBook(state.books, businessId, (book) => {
            const person = book.staff.find((entry) => entry.id === staffId);
            if (!person) return book;
            const owners = book.staff.filter((entry) => entry.role === "dueno");
            if (person.role === "dueno" && owners.length <= 1) return book;
            return { ...book, staff: book.staff.filter((entry) => entry.id !== staffId) };
          }),
        })),
      resetStaffPassword: (businessId, staffId, password) => {
        const next = password.trim();
        if (next.length < 4) return false;
        let changed = false;
        set((state) => ({
          books: state.books.map((book) => {
            if (book.id !== businessId || !book.staff.some((person) => person.id === staffId)) return book;
            changed = true;
            return {
              ...book,
              staff: book.staff.map((person) => (person.id === staffId ? { ...person, password: next } : person)),
            };
          }),
        }));
        return changed;
      },
      changeStaffPassword: (businessId, staffId, current, password) => {
        const next = password.trim();
        if (next.length < 4) return false;
        let changed = false;
        set((state) => ({
          books: state.books.map((book) => {
            if (book.id !== businessId) return book;
            const person = book.staff.find((entry) => entry.id === staffId);
            if (!person || person.password !== current) return book;
            changed = true;
            return {
              ...book,
              staff: book.staff.map((entry) => (entry.id === staffId ? { ...entry, password: next } : entry)),
            };
          }),
        }));
        return changed;
      },
      changeAdminPassword: (adminId, current, password) => {
        const next = password.trim();
        if (next.length < 4) return false;
        let changed = false;
        set((state) => {
          const admin = state.admins.find((entry) => entry.id === adminId);
          if (!admin || admin.password !== current) return state;
          changed = true;
          return {
            admins: state.admins.map((entry) => (entry.id === adminId ? { ...entry, password: next } : entry)),
          };
        });
        return changed;
      },
      deleteBusiness: (businessId) =>
        set((state) => ({ books: state.books.filter((book) => book.id !== businessId) })),
      clearExamples: () =>
        set((state) => ({
          books: state.books.filter((book) => book.id !== "norte" && book.id !== "loma" && book.id !== "sur"),
        })),
      setBusinessStatus: (businessId, status, note) =>
        set((state) => ({
          books: state.books.map((book) =>
            book.id === businessId
              ? { ...book, status, suspendNote: status === "suspendido" ? note.trim() || "Falta de pago" : "" }
              : book,
          ),
        })),
      createBusiness: (input) => {
        const name = input.name.trim();
        const city = input.city.trim();
        const ownerName = input.ownerName.trim();
        const username = input.username.trim().toLowerCase();
        const email = input.email.trim().toLowerCase();
        if (
          name.length < 2 ||
          city.length < 2 ||
          ownerName.length < 2 ||
          username.length < 3 ||
          !email.includes("@") ||
          input.password.length < 4
        ) {
          return null;
        }
        let id: string | null = null;
        set((state) => {
          if (loginTaken(state, username, email)) return state;
          const book = blankBook({
            name,
            city,
            owner: { name: ownerName, username, email, password: input.password },
          });
          id = book.id;
          return { books: [book, ...state.books] };
        });
        return id ? { id } : null;
      },
      resetDemo: () => set({ books: demoBooks(), admins: demoAdmins() }),
    }),
    {
      name: "mesa-plataforma-v2",
      storage: createJSONStorage(memoryStorage),
      skipHydration: true,
      partialize: (state) => ({ books: state.books, admins: state.admins }),
    },
  ),
);

export const EMPTY_LINES: Book["drafts"][string] = [];

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === "mesa-plataforma-v2") void useMesa.persist.rehydrate();
  });
}

export type LoginMatch =
  | { kind: "admin"; id: string; name: string }
  | { kind: "staff"; id: string; name: string; role: StaffRole; businessId: string };

export function matchLogin(identifier: string, password: string): LoginMatch | null {
  const id = identifier.trim().toLowerCase();
  if (!id || !password) return null;
  const state = useMesa.getState();
  const admin = state.admins.find(
    (account) =>
      account.password === password &&
      (account.email.toLowerCase() === id || account.username.toLowerCase() === id),
  );
  if (admin) return { kind: "admin", id: admin.id, name: admin.name };
  for (const book of state.books) {
    const person = book.staff.find(
      (account) =>
        account.password === password &&
        (account.email.toLowerCase() === id || account.username.toLowerCase() === id),
    );
    if (person) {
      return {
        kind: "staff",
        id: person.id,
        name: person.name,
        role: person.role,
        businessId: book.id,
      };
    }
  }
  return null;
}
