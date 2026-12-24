import {
  nid,
  type AdminAccount,
  type Book,
  type Category,
  type DiningTable,
  type Ingredient,
  type Line,
  type MenuItem,
  type Recipe,
  type Staff,
  type Zone,
} from "@/lib/restaurant/model";

function menuItem(
  id: string,
  name: string,
  detail: string,
  price: number,
  category: Category,
): MenuItem {
  return { id, name, detail, price, category, available: true };
}

function lineOf(menu: MenuItem[], id: string, qty: number, note = ""): Line {
  const item = menu.find((entry) => entry.id === id);
  if (!item) throw new Error(`missing ${id}`);
  return {
    key: `${id}-${note || "plain"}`,
    itemId: item.id,
    name: item.name,
    price: item.price,
    qty,
    note,
    category: item.category,
  };
}

function table(
  id: string,
  seats: number,
  zone: Zone,
  extra?: Partial<Pick<DiningTable, "guests" | "status" | "serviceId">>,
): DiningTable {
  return {
    id,
    seats,
    zone,
    guests: extra?.guests ?? 0,
    status: extra?.status ?? "libre",
    serviceId: extra?.serviceId ?? `svc-${id}`,
  };
}

const NORTE_MENU: MenuItem[] = [
  menuItem("ostiones", "Ostiones al mezcal", "Manzanilla, pepino y chile costeño", 245, "entradas"),
  menuItem("aguachile", "Aguachile negro", "Camarón, chile pasilla y pepino", 265, "entradas"),
  menuItem("tartar", "Tartar de atún", "Ajonjolí, aguacate y tostada de maíz", 280, "entradas"),
  menuItem("elote", "Elote de la casa", "Mayonesa de chile, queso y lima", 95, "entradas"),
  menuItem("ribeye", "Ribeye al carbón", "400 g, sal de gusano y cebollitas", 640, "fuertes"),
  menuItem("pato", "Pato en mole negro", "Mole de olla y ajonjolí tostado", 430, "fuertes"),
  menuItem("pescado", "Pescado a la brasa", "Mantequilla de epazote y verdolagas", 390, "fuertes"),
  menuItem("huitla", "Huitlacoche y requesón", "Maíz azul y hoja santa", 240, "fuertes"),
  menuItem("mezcal", "Mezcal espadín", "Copa con naranja agria", 180, "bebidas"),
  menuItem("vino", "Vino de la casa", "Copa, tinto o blanco", 160, "bebidas"),
  menuItem("agua", "Agua mineral", "Con o sin gas", 55, "bebidas"),
  menuItem("jamaica", "Jamaica y jengibre", "Fría, sin azúcar de más", 70, "bebidas"),
  menuItem("cafe", "Café de olla", "Piloncillo y canela", 60, "bebidas"),
  menuItem("flan", "Flan de cacao", "Sal marina", 145, "postres"),
  menuItem("helado", "Helado de mezcal", "Toronja", 130, "postres"),
  menuItem("pan", "Pan de elote", "Mantequilla quemada", 120, "postres"),
];

function norteBook(now: number): Book {
  const agoMin = (minutes: number) => now - minutes * 60_000;
  const line = (id: string, qty: number, note = "") => lineOf(NORTE_MENU, id, qty, note);
  return {
    id: "norte",
    name: "Casa Norte",
    city: "Ciudad de México",
    status: "activo",
    suspendNote: "",
    clabe: "012180001234567897",
    bank: "Banco demo",
    holder: "Casa Norte SA de CV",
    menu: NORTE_MENU.map((item) => ({ ...item })),
    ingredients: [
      { id: "camaron", name: "Camarón", unit: "kg", stock: 4.2, min: 1 },
      { id: "atun", name: "Atún", unit: "kg", stock: 2.4, min: 0.8 },
      { id: "res", name: "Ribeye", unit: "kg", stock: 6, min: 1.5 },
      { id: "pato", name: "Pato", unit: "kg", stock: 3.1, min: 1 },
      { id: "pescado", name: "Pescado", unit: "kg", stock: 2.6, min: 1 },
      { id: "maiz", name: "Maíz", unit: "kg", stock: 8, min: 2 },
      { id: "mezcal", name: "Mezcal espadín", unit: "lt", stock: 7.5, min: 2 },
      { id: "vino", name: "Vino de la casa", unit: "lt", stock: 4, min: 1 },
      { id: "agua", name: "Agua mineral", unit: "pza", stock: 36, min: 12 },
      { id: "jamaica", name: "Jamaica", unit: "kg", stock: 0.3, min: 0.8 },
      { id: "cafe", name: "Café", unit: "kg", stock: 1.4, min: 0.4 },
      { id: "cacao", name: "Cacao", unit: "kg", stock: 0.2, min: 0.4 },
    ],
    recipes: [
      { itemId: "ostiones", ingredientId: "camaron", qty: 0.08 },
      { itemId: "aguachile", ingredientId: "camaron", qty: 0.12 },
      { itemId: "tartar", ingredientId: "atun", qty: 0.1 },
      { itemId: "elote", ingredientId: "maiz", qty: 0.15 },
      { itemId: "ribeye", ingredientId: "res", qty: 0.4 },
      { itemId: "pato", ingredientId: "pato", qty: 0.28 },
      { itemId: "pescado", ingredientId: "pescado", qty: 0.3 },
      { itemId: "huitla", ingredientId: "maiz", qty: 0.2 },
      { itemId: "mezcal", ingredientId: "mezcal", qty: 0.06 },
      { itemId: "vino", ingredientId: "vino", qty: 0.15 },
      { itemId: "agua", ingredientId: "agua", qty: 1 },
      { itemId: "jamaica", ingredientId: "jamaica", qty: 0.04 },
      { itemId: "cafe", ingredientId: "cafe", qty: 0.02 },
      { itemId: "flan", ingredientId: "cacao", qty: 0.04 },
      { itemId: "helado", ingredientId: "mezcal", qty: 0.03 },
      { itemId: "pan", ingredientId: "maiz", qty: 0.12 },
    ],
    purchases: [
      {
        id: "buy-norte-1",
        supplier: "Mercado de San Juan",
        note: "Compra del lunes",
        createdAt: agoMin(60 * 26),
        lines: [
          { ingredientId: "res", name: "Ribeye", qty: 8, unit: "kg", cost: 2800 },
          { ingredientId: "camaron", name: "Camarón", qty: 5, unit: "kg", cost: 1640 },
          { ingredientId: "mezcal", name: "Mezcal espadín", qty: 6, unit: "lt", cost: 1920 },
        ],
      },
    ],
    staff: [
      { id: "st-ana", name: "Ana Ruiz", role: "dueno", username: "ana", email: "ana@norte.mesa", password: "norte" },
      { id: "st-luis", name: "Luis", role: "mesero", username: "luis", email: "luis@norte.mesa", password: "sala" },
      { id: "st-marta", name: "Marta", role: "cajera", username: "marta", email: "marta@norte.mesa", password: "caja" },
      { id: "st-coco", name: "Coco", role: "cocinero", username: "coco", email: "coco@norte.mesa", password: "fuego" },
    ],
    tables: [
      table("1", 2, "salon"),
      table("2", 4, "salon", { guests: 3, status: "ocupada", serviceId: "svc-2" }),
      table("3", 4, "salon"),
      table("4", 2, "salon", { guests: 2, status: "cuenta", serviceId: "svc-4" }),
      table("5", 4, "terraza", { guests: 4, status: "ocupada", serviceId: "svc-5" }),
      table("6", 2, "terraza"),
      table("7", 6, "terraza"),
      table("8", 2, "barra", { guests: 1, status: "ocupada", serviceId: "svc-8" }),
      table("9", 2, "barra"),
      table("10", 4, "salon"),
      table("11", 2, "salon"),
      table("12", 4, "terraza"),
    ],
    tickets: [
      {
        id: "tkt-5",
        tableId: "5",
        serviceId: "svc-5",
        status: "nuevo",
        createdAt: agoMin(4),
        lines: [line("aguachile", 1), line("elote", 2)],
      },
      {
        id: "tkt-2",
        tableId: "2",
        serviceId: "svc-2",
        status: "preparando",
        createdAt: agoMin(14),
        lines: [line("ribeye", 1, "Término medio"), line("agua", 2)],
      },
      {
        id: "tkt-8",
        tableId: "8",
        serviceId: "svc-8",
        status: "listo",
        createdAt: agoMin(18),
        lines: [line("mezcal", 2, "Sin naranja"), line("cafe", 1)],
      },
      {
        id: "tkt-4",
        tableId: "4",
        serviceId: "svc-4",
        status: "listo",
        createdAt: agoMin(32),
        lines: [line("pato", 2), line("mezcal", 2)],
      },
    ],
    calls: [
      {
        id: "call-4",
        tableId: "4",
        serviceId: "svc-4",
        reason: "cuenta",
        createdAt: agoMin(2),
        open: true,
      },
      {
        id: "call-8",
        tableId: "8",
        serviceId: "svc-8",
        reason: "agua",
        createdAt: agoMin(7),
        open: true,
      },
    ],
    payments: [
      {
        id: "pay-1",
        tableId: "6",
        serviceId: "svc-hist-1",
        amount: 820,
        tip: 123,
        method: "transferencia",
        createdAt: agoMin(40),
        byCategory: { entradas: 245, fuertes: 430, bebidas: 145, postres: 0 },
      },
      {
        id: "pay-2",
        tableId: "1",
        serviceId: "svc-hist-2",
        amount: 510,
        tip: 0,
        method: "efectivo",
        createdAt: agoMin(95),
        byCategory: { entradas: 95, fuertes: 240, bebidas: 175, postres: 0 },
      },
      {
        id: "pay-3",
        tableId: "7",
        serviceId: "svc-hist-3",
        amount: 1460,
        tip: 219,
        method: "tarjeta",
        createdAt: agoMin(150),
        byCategory: { entradas: 360, fuertes: 860, bebidas: 240, postres: 0 },
      },
      {
        id: "pay-4",
        tableId: "9",
        serviceId: "svc-hist-4",
        amount: 390,
        tip: 40,
        method: "transferencia",
        createdAt: agoMin(210),
        byCategory: { entradas: 0, fuertes: 0, bebidas: 250, postres: 140 },
      },
      {
        id: "pay-5",
        tableId: "10",
        serviceId: "svc-hist-5",
        amount: 1180,
        tip: 180,
        method: "tarjeta",
        createdAt: agoMin(280),
        byCategory: { entradas: 280, fuertes: 640, bebidas: 115, postres: 145 },
      },
      {
        id: "pay-6",
        tableId: "3",
        serviceId: "svc-hist-6",
        amount: 700,
        tip: 70,
        method: "efectivo",
        createdAt: agoMin(360),
        byCategory: { entradas: 190, fuertes: 390, bebidas: 120, postres: 0 },
      },
    ],
    drafts: {},
  };
}

function lomaBook(now: number): Book {
  const menu = [
    menuItem("taco", "Taco de guisado", "Salsa verde y cebolla", 45, "fuertes"),
    menuItem("consome", "Consomé", "Garbanzo y arroz", 70, "fuertes"),
    menuItem("agua", "Agua del día", "Horchata o jamaica", 30, "bebidas"),
  ];
  return {
    id: "loma",
    name: "Taller Loma",
    city: "Guadalajara",
    status: "activo",
    suspendNote: "",
    clabe: "014320009876543210",
    bank: "Banco demo",
    holder: "Taller Loma",
    menu,
    ingredients: [
      { id: "guisado", name: "Guisado", unit: "kg", stock: 3, min: 1 },
      { id: "agua", name: "Agua del día", unit: "lt", stock: 8, min: 2 },
    ],
    recipes: [
      { itemId: "taco", ingredientId: "guisado", qty: 0.08 },
      { itemId: "consome", ingredientId: "guisado", qty: 0.12 },
      { itemId: "agua", ingredientId: "agua", qty: 0.3 },
    ],
    purchases: [],
    staff: [
      { id: "st-ines", name: "Inés", role: "dueno", username: "ines", email: "ines@loma.mesa", password: "loma" },
      { id: "st-pedro", name: "Pedro", role: "mesero", username: "pedro", email: "pedro@loma.mesa", password: "sala" },
    ],
    tables: [
      table("1", 4, "salon", { guests: 2, status: "ocupada", serviceId: "svc-l1" }),
      table("2", 4, "salon"),
      table("3", 2, "terraza"),
      table("4", 2, "barra"),
    ],
    tickets: [
      {
        id: "tkt-l1",
        tableId: "1",
        serviceId: "svc-l1",
        status: "preparando",
        createdAt: now - 8 * 60_000,
        lines: [lineOf(menu, "taco", 3), lineOf(menu, "agua", 2)],
      },
    ],
    calls: [],
    payments: [],
    drafts: {},
  };
}

function surBook(): Book {
  return {
    id: "sur",
    name: "Fondo Sur",
    city: "Puebla",
    status: "suspendido",
    suspendNote: "Falta de pago",
    clabe: "021580001111222233",
    bank: "Banco demo",
    holder: "Fondo Sur",
    menu: [menuItem("sopa", "Sopa del día", "Caldo y verdura", 80, "fuertes")],
    ingredients: [],
    recipes: [],
    purchases: [],
    staff: [{ id: "st-sur", name: "Dueño", role: "dueno", username: "sur", email: "sur@fondo.mesa", password: "sur" }],
    tables: [table("1", 4, "salon"), table("2", 4, "salon")],
    tickets: [],
    calls: [],
    payments: [],
    drafts: {},
  };
}

export function demoBooks(now = Date.now()): Book[] {
  return [norteBook(now), lomaBook(now), surBook()];
}

function fakeClabe() {
  let body = "646";
  for (let index = 0; index < 15; index += 1) body += Math.floor(Math.random() * 10);
  return body;
}

export function demoAdmins(): AdminAccount[] {
  return [{ id: "admin", name: "Administrador", username: "admin", email: "admin@mesa.app", password: "mesa" }];
}

export function blankBook(input: {
  name: string;
  city: string;
  owner: Pick<Staff, "name" | "username" | "email" | "password">;
}): Book {
  const id = nid("biz");
  const staff: Staff[] = [{ id: nid("st"), role: "dueno", ...input.owner }];
  const menu = [
    menuItem(nid("pl"), "Platillo de la casa", "Cámbialo en la carta", 180, "fuertes"),
    menuItem(nid("bb"), "Agua fresca", "Del día", 40, "bebidas"),
  ];
  const ingredients: Ingredient[] = [];
  const recipes: Recipe[] = [];
  return {
    id,
    name: input.name,
    city: input.city,
    status: "activo",
    suspendNote: "",
    clabe: fakeClabe(),
    bank: "Banco demo",
    holder: input.name,
    menu,
    ingredients,
    recipes,
    purchases: [],
    staff,
    tables: [1, 2, 3, 4, 5, 6].map((n) => table(String(n), n % 3 === 0 ? 2 : 4, n > 4 ? "terraza" : "salon")),
    tickets: [],
    calls: [],
    payments: [],
    drafts: {},
  };
}
