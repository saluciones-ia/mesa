import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Button, Sheet } from "@/components/mesa/ui";
import { cn } from "@/lib/cn";
import { clearSession, readSession } from "@/lib/restaurant/session";
import { useMesa } from "@/lib/restaurant/store";

const FIELD =
  "h-11 w-full rounded-md border border-line bg-subtle px-3 text-sm text-fg outline-none placeholder:text-faint";

export function PlatformApp() {
  const navigate = useNavigate();
  const books = useMesa((state) => state.books);
  const [allowed, setAllowed] = useState(false);
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [created, setCreated] = useState<string | null>(null);
  const [suspendId, setSuspendId] = useState<string | null>(null);
  const [note, setNote] = useState("Falta de pago");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [adminId, setAdminId] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [nextPassword, setNextPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const target = books.find((book) => book.id === suspendId) ?? null;
  const removing = books.find((book) => book.id === deleteId) ?? null;
  const active = books.filter((book) => book.status === "activo").length;
  const paused = books.length - active;

  useEffect(() => {
    const session = readSession();
    if (!session) {
      void navigate({ to: "/", replace: true });
      return;
    }
    if (session.kind !== "admin") {
      void navigate({ to: "/negocio/$businessId", params: { businessId: session.businessId }, replace: true });
      return;
    }
    setAdminId(session.accountId);
    setAllowed(true);
  }, [navigate]);

  if (!allowed) return <main className="min-h-dvh bg-bg" />;

  return (
    <main className="mx-auto min-h-dvh max-w-3xl px-4 py-8">
      <Link to="/" className="text-sm text-muted" onClick={() => clearSession()}>
        Salir
      </Link>
      <div className="mt-4 flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">Tu panel</p>
          <h1 className="font-display text-4xl tracking-tight">Negocios</h1>
        </div>
        <p className="text-sm text-muted tabular-nums">
          {active} activos · {paused} {paused === 1 ? "suspendido" : "suspendidos"}
        </p>
      </div>
      <p className="mt-3 max-w-lg text-muted">
        Desde aquí das de alta un local, lo suspendes o lo quitas. Nadie más ve esta lista.
      </p>

      {books.length === 0 ? <p className="mt-8 text-muted">No hay negocios. Da de alta el primero.</p> : null}

      <ul className="mt-8 space-y-3">
        {books.map((book) => {
          const serving = book.tables.filter((table) => table.status !== "libre").length;
          return (
            <li key={book.id} className="rounded-xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl">{book.name}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {book.city} · {book.status === "activo" ? "Activo" : `Suspendido${book.suspendNote ? ` · ${book.suspendNote}` : ""}`}
                  </p>
                  <p className="text-sm text-muted">
                    Dueño: {book.staff.find((person) => person.role === "dueno")?.email ?? "sin correo"}
                  </p>
                </div>
                <p className="text-sm tabular-nums text-muted">{serving} en servicio</p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {book.status === "activo" ? (
                  <Link
                    to="/negocio/$businessId"
                    params={{ businessId: book.id }}
                    className="press inline-flex h-11 items-center rounded-md bg-bone px-4 text-sm font-medium text-ink"
                  >
                    Abrir
                  </Link>
                ) : (
                  <Button onClick={() => useMesa.getState().setBusinessStatus(book.id, "activo", "")}>
                    Reactivar
                  </Button>
                )}
                {book.status === "activo" ? (
                  <Button
                    variant="line"
                    onClick={() => {
                      setNote("Falta de pago");
                      setSuspendId(book.id);
                    }}
                  >
                    Suspender
                  </Button>
                ) : null}
                <Button variant="line" onClick={() => setDeleteId(book.id)}>
                  Eliminar
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <form
        className="mt-10 max-w-lg space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          const result = useMesa.getState().createBusiness({
            name,
            city,
            ownerName,
            username,
            email,
            password,
          });
          if (!result) {
            setError("Completa el local y un acceso de dueño que no esté repetido.");
            return;
          }
          setCreated(`${name.trim()} quedó activo. El dueño entra con ${email.trim() || username.trim()}.`);
          setName("");
          setCity("");
          setOwnerName("");
          setUsername("");
          setEmail("");
          setPassword("");
          setError("");
        }}
      >
        <h2 className="font-display text-2xl">Nuevo negocio</h2>
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre del local" className={FIELD} />
        <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Ciudad" className={FIELD} />
        <input value={ownerName} onChange={(event) => setOwnerName(event.target.value)} placeholder="Nombre del dueño" className={FIELD} />
        <input value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Usuario del dueño" autoComplete="off" className={FIELD} />
        <input value={email} onChange={(event) => setEmail(event.target.value)} placeholder="Correo del dueño" autoComplete="off" className={FIELD} />
        <input value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Contraseña" type="password" autoComplete="new-password" className={FIELD} />
        {error ? <p className="text-sm text-warn">{error}</p> : null}
        {created ? <p className="text-sm text-muted">{created}</p> : null}
        <Button type="submit">Dar de alta</Button>
      </form>

      <form
        className="mt-10 max-w-lg space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!adminId) return;
          const ok = useMesa.getState().changeAdminPassword(adminId, currentPassword, nextPassword);
          setPasswordMessage(ok ? "Contraseña actualizada." : "La actual no coincide, o la nueva es corta.");
          if (ok) {
            setCurrentPassword("");
            setNextPassword("");
          }
        }}
      >
        <h2 className="font-display text-2xl">Tu contraseña</h2>
        <input
          type="password"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          placeholder="Contraseña actual"
          autoComplete="current-password"
          className={FIELD}
        />
        <input
          type="password"
          value={nextPassword}
          onChange={(event) => setNextPassword(event.target.value)}
          placeholder="Nueva contraseña"
          autoComplete="new-password"
          className={FIELD}
        />
        {passwordMessage ? <p className="text-sm text-muted">{passwordMessage}</p> : null}
        <Button type="submit" variant="line">
          Cambiar mi contraseña
        </Button>
      </form>

      <div className="mt-8 flex flex-wrap gap-4">
        <button type="button" className="h-11 text-sm text-muted" onClick={() => useMesa.getState().clearExamples()}>
          Quitar ejemplos
        </button>
        <button type="button" className="h-11 text-sm text-muted" onClick={() => useMesa.getState().resetDemo()}>
          Restaurar demostración
        </button>
      </div>

      <Sheet open={target !== null} title="Suspender" onClose={() => setSuspendId(null)}>
        {target ? (
          <div>
            <h2 className="font-display text-3xl">Suspender {target.name}</h2>
            <p className="mt-2 text-sm text-muted">El equipo y las mesas dejan de operar hasta que lo reactives.</p>
            <label className="mt-4 block text-sm text-muted" htmlFor="motivo">
              Motivo
            </label>
            <input id="motivo" value={note} onChange={(event) => setNote(event.target.value)} className={cn(FIELD, "mt-2")} />
            <Button
              className="mt-4 w-full"
              onClick={() => {
                useMesa.getState().setBusinessStatus(target.id, "suspendido", note);
                setSuspendId(null);
              }}
            >
              Suspender ahora
            </Button>
          </div>
        ) : null}
      </Sheet>

      <Sheet open={removing !== null} title="Eliminar" onClose={() => setDeleteId(null)}>
        {removing ? (
          <div>
            <h2 className="font-display text-3xl">Eliminar {removing.name}</h2>
            <p className="mt-2 text-sm text-muted">Se borra el local, su equipo y sus mesas. No se puede deshacer.</p>
            <Button
              className="mt-4 w-full"
              onClick={() => {
                useMesa.getState().deleteBusiness(removing.id);
                setDeleteId(null);
              }}
            >
              Eliminar ahora
            </Button>
          </div>
        ) : null}
      </Sheet>
    </main>
  );
}
