import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { mxn, type HourBar } from "@/lib/restaurant/model";

export function SalesChart({ data }: { data: HourBar[] }) {
  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barCategoryGap={10}>
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--color-faint)", fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis hide />
          <Tooltip
            cursor={{ fill: "var(--color-subtle)" }}
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-line)",
              borderRadius: 12,
              color: "var(--color-fg)",
            }}
            formatter={(value) => {
              const amount = typeof value === "number" ? value : Number(value ?? 0);
              return [mxn(Number.isFinite(amount) ? amount : 0), "Venta"];
            }}
          />
          <Bar dataKey="total" fill="var(--color-bone)" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
