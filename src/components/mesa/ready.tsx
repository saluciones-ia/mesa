import { useEffect, type ReactNode } from "react";
import { useMesa } from "@/lib/restaurant/store";

export function MesaReady({ children }: { children: ReactNode }) {
  useEffect(() => {
    void useMesa.persist.rehydrate();
    const onStorage = (event: StorageEvent) => {
      if (event.key === "mesa-casa-norte-v1") void useMesa.persist.rehydrate();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return children;
}
