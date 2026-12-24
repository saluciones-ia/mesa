export type Gate =
  | { kind: "admin"; accountId: string }
  | { kind: "staff"; accountId: string; businessId: string };

const KEY = "mesa-sesion-v1";

export function readSession(): Gate | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Gate;
    if (parsed.kind === "admin" && parsed.accountId) return parsed;
    if (parsed.kind === "staff" && parsed.accountId && parsed.businessId) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function writeSession(session: Gate) {
  sessionStorage.setItem(KEY, JSON.stringify(session));
}

export function clearSession() {
  sessionStorage.removeItem(KEY);
}
