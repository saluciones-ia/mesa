import { pullMesa, pushMesa } from "@/lib/restaurant/sync";
import { useMesa } from "@/lib/restaurant/store";

let base = 0;
let applying = false;
let pushing = false;
let pending = false;
let timer: number | null = null;

async function flush() {
  if (pushing) {
    pending = true;
    return;
  }
  pushing = true;
  try {
    const { books, admins } = useMesa.getState();
    const saved = await pushMesa({ data: { base, books, admins } });
    base = saved.revision;
    if (saved.merged) {
      applying = true;
      useMesa.setState({ books: saved.books, admins: saved.admins });
      applying = false;
    }
  } catch {
    // El local sigue. El siguiente intento reintenta.
  } finally {
    pushing = false;
    if (pending) {
      pending = false;
      queuePush();
    }
  }
}

function queuePush() {
  if (applying) return;
  if (timer) window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    timer = null;
    void flush();
  }, 250);
}

async function pull() {
  const remote = await pullMesa();
  if (remote.revision === base) return;
  applying = true;
  useMesa.setState({ books: remote.books, admins: remote.admins });
  base = remote.revision;
  applying = false;
}

export function startMesaSync() {
  let stopped = false;
  const poll = window.setInterval(() => {
    if (!stopped && !pushing) void pull().catch(() => undefined);
  }, 2000);

  const unsub = useMesa.subscribe(() => {
    if (!applying) queuePush();
  });

  void (async () => {
    try {
      const remote = await pullMesa();
      if (stopped) return;
      if (remote.revision === 0) {
        const { books, admins } = useMesa.getState();
        const saved = await pushMesa({ data: { base: 0, books, admins } });
        base = saved.revision;
      } else {
        applying = true;
        useMesa.setState({ books: remote.books, admins: remote.admins });
        base = remote.revision;
        applying = false;
      }
    } catch {
      // Sin servidor compartido, cada celular sigue con su copia local.
    }
  })();

  return () => {
    stopped = true;
    window.clearInterval(poll);
    unsub();
    if (timer) window.clearTimeout(timer);
  };
}
