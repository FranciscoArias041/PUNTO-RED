import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from "recharts";

type Props = {
  created: number;
  paid: number;
  canceled: number;
  expired: number;
};

const dataFrom = (p: Props) => ([
  { key: "created",   label: "Pendientes", value: p.created,   color: "#60A5FA" }, // azul
  { key: "paid",      label: "Pagadas",    value: p.paid,      color: "#34D399" }, // verde
  { key: "canceled",  label: "Canceladas", value: p.canceled,  color: "#F87171" }, // rojo
  { key: "expired",   label: "Vencidas",   value: p.expired,   color: "#FBBF24" }, // ámbar
]);

export default function StatusBarChart(props: Props) {
  const data = dataFrom(props);

  return (
    <div className="w-full h-[380px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 24, left: 12, bottom: 12 }}>
          {/* ¡Fondo del área del gráfico transparente! */}
          <CartesianGrid stroke="rgba(255,255,255,.08)" />
          <XAxis
            dataKey="label"
            tick={{ fill: "rgba(255,255,255,.75)", fontSize: 12 }}
            axisLine={{ stroke: "rgba(255,255,255,.25)" }}
            tickLine={{ stroke: "rgba(255,255,255,.25)" }}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: "rgba(255,255,255,.75)", fontSize: 12 }}
            axisLine={{ stroke: "rgba(255,255,255,.25)" }}
            tickLine={{ stroke: "rgba(255,255,255,.25)" }}
          />
          <Tooltip
            cursor={{ fill: "rgba(255,255,255,.03)" }}
            contentStyle={{
              background: "rgba(24,24,27,.95)",
              border: "1px solid rgba(255,255,255,.12)",
              borderRadius: 10,
              color: "#fff",
            }}
            formatter={(value: any, _name, item) => [value, (item?.payload?.label ?? "Total")]}
          />
          {/* OJO: sin 'background' en <Bar>, así evitamos el rectángulo pálido */}
          <Bar dataKey="value" radius={[10, 10, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.key} fill={d.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
