export async function enableAlerts(): Promise<NotificationPermission | "unsupported"> {
  if (typeof window === "undefined" || typeof Notification === "undefined") return "unsupported";
  try {
    await navigator.serviceWorker?.register("/mesa-sw.js");
  } catch {
    // El aviso del sistema sigue disponible sin el service worker.
  }
  return Notification.requestPermission();
}

export function alertPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

export async function ping(title: string, body: string, tag: string) {
  if (typeof window === "undefined" || typeof Notification === "undefined") return;
  if (Notification.permission !== "granted") return;
  navigator.vibrate?.(180);
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) {
      await registration.showNotification(title, {
        body,
        tag,
        icon: "/favicon.svg",
      });
      return;
    }
  } catch {
    // Sigue el aviso directo.
  }
  new Notification(title, { body, tag, icon: "/favicon.svg" });
}
