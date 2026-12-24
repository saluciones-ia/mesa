import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { readSession, writeSession } from "@/lib/restaurant/session";
import { matchLogin } from "@/lib/restaurant/store";

export const Route = createFileRoute("/")({
  component: Home,
  head: () => ({ meta: [{ title: "Entrar · MESA" }] }),
});

function Home() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const session = readSession();
    if (!session) {
      setReady(true);
      return;
    }
    if (session.kind === "admin") void navigate({ to: "/panel", replace: true });
    else void navigate({ to: "/negocio/$businessId", params: { businessId: session.businessId }, replace: true });
  }, [navigate]);

  if (!ready) return <main className="min-h-dvh bg-bg" />;

  return (
    <main className="mx-auto grid min-h-dvh max-w-6xl content-center gap-10 px-5 py-10 md:grid-cols-2 md:items-center md:px-8">
      <section>
        <p className="text-sm font-medium text-muted">Acceso</p>
        <h1 className="mt-3 font-display text-6xl tracking-tight text-fg md:text-7xl">MESA</h1>
        <p className="mt-4 max-w-md text-lg text-muted">
          Entra con tu correo o usuario. El administrador ve los negocios. El dueño, la cajera y el mesero entran solo al suyo.
        </p>
      </section>
      <form
        className="rounded-xl border border-line bg-surface p-4"
        onSubmit={(event) => {
          event.preventDefault();
          const match = matchLogin(identifier, password);
          if (!match) {
            setError("Correo, usuario o contraseña no coinciden.");
            return;
          }
          if (match.kind === "admin") {
            writeSession({ kind: "admin", accountId: match.id });
            void navigate({ to: "/panel" });
            return;
          }
          writeSession({ kind: "staff", accountId: match.id, businessId: match.businessId });
          void navigate({ to: "/negocio/$businessId", params: { businessId: match.businessId } });
        }}
      >
        <label className="block text-sm text-muted" htmlFor="acceso">
          Correo o usuario
        </label>
        <input
          id="acceso"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          autoComplete="username"
          className="mt-2 h-12 w-full rounded-md border border-line bg-subtle px-3 text-fg outline-none"
        />
        <label className="mt-4 block text-sm text-muted" htmlFor="clave">
          Contraseña
        </label>
        <input
          id="clave"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="current-password"
          className="mt-2 h-12 w-full rounded-md border border-line bg-subtle px-3 text-fg outline-none"
        />
        {error ? <p className="mt-3 text-sm text-warn">{error}</p> : null}
        <button
          type="submit"
          className="press mt-4 flex h-12 w-full items-center justify-center rounded-md bg-bone text-sm font-medium text-ink"
        >
          Entrar
        </button>
        <p className="mt-4 text-sm text-faint">El comensal no usa esta entrada. Abre la página de su mesa.</p>
        <Link to="/escaner" className="mt-2 inline-flex h-11 items-center text-sm text-muted">
          Tengo un código de mesa
        </Link>
      </form>
    </main>
  );
}
