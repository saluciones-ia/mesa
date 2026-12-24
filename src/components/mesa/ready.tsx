import { useEffect, type ReactNode } from "react";
import { startMesaSync } from "@/lib/restaurant/live";
import { useMesa } from "@/lib/restaurant/store";

export function MesaReady({ children }: { children: ReactNode }) {
  useEffect(() => {
    let stop = () => {};
    let cancel = false;
    void useMesa.persist.rehydrate().then(() => {
      if (!cancel) stop = startMesaSync();
    });
    return () => {
      cancel = true;
      stop();
    };
  }, []);

  return children;
}
