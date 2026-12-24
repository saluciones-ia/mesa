import { useEffect, useState } from "react";
import { ago } from "@/lib/restaurant/model";

export function Ago({ ts }: { ts: number }) {
  const [label, setLabel] = useState("ahora");

  useEffect(() => {
    const update = () => setLabel(ago(ts));
    update();
    const id = window.setInterval(update, 30000);
    return () => window.clearInterval(id);
  }, [ts]);

  return <span className="tabular-nums">{label}</span>;
}
