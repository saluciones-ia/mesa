import { useMemo } from "react";
import { cn } from "@/lib/cn";

export function TableMark({ id, className }: { id: string; className?: string }) {
  const cells = useMemo(() => {
    let hash = 2166136261;
    const seed = `mesa-${id}`;
    for (let index = 0; index < seed.length; index += 1) {
      hash ^= seed.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return Array.from({ length: 49 }, (_, index) => {
      const row = Math.floor(index / 7);
      const col = index % 7;
      const finder =
        (row < 3 && col < 3) || (row < 3 && col > 3) || (row > 3 && col < 3);
      if (finder) {
        const localRow = row > 3 ? row - 4 : row;
        const localCol = col > 3 ? col - 4 : col;
        const border = localRow === 0 || localRow === 2 || localCol === 0 || localCol === 2;
        const center = localRow === 1 && localCol === 1;
        return border || center;
      }
      hash = Math.imul(hash ^ (hash >>> 16), 2246822507);
      return (hash >>> 0) % 3 !== 0;
    });
  }, [id]);

  return (
    <div className={cn("grid grid-cols-7 gap-px bg-bone p-1.5", className)} aria-hidden="true">
      {cells.map((on, index) => (
        <span key={index} className={cn("aspect-square", on ? "bg-ink" : "bg-bone")} />
      ))}
    </div>
  );
}
