"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatRupiah } from "@/lib/format";

export interface MonthlyProfitabilityPoint {
  monthLabel: string;
  omzetExPpn: number;
  modalDanFee: number;
  marginBersih: number;
}

function formatCompactRp(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)}jt`;
  }
  if (abs >= 1_000) {
    return `${Math.round(value / 1_000)}rb`;
  }
  return String(value);
}

export function ProfitabilityChart({
  data,
}: {
  data: MonthlyProfitabilityPoint[];
}) {
  return (
    <div className="h-[280px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={data}
          margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
          barGap={4}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#F1F5F9"
          />
          <XAxis
            dataKey="monthLabel"
            tickLine={false}
            axisLine={{ stroke: "#E2E8F0" }}
            tick={{ fill: "#64748B", fontSize: 12 }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={58}
            tickFormatter={formatCompactRp}
            tick={{
              fill: "#64748B",
              fontSize: 11,
              fontFamily: "var(--font-ibm-plex-mono), monospace",
            }}
          />
          <Tooltip
            cursor={{ fill: "#F8FAFC" }}
            contentStyle={{
              backgroundColor: "#FFFFFF",
              border: "1px solid #E2E8F0",
              borderRadius: "8px",
              boxShadow: "0 1px 2px rgba(15,23,42,0.06)",
              fontSize: "12px",
            }}
            formatter={(value, name) => {
              const label =
                name === "omzetExPpn"
                  ? "Omzet ex-PPN"
                  : name === "modalDanFee"
                    ? "Modal + Fee"
                    : "Margin Bersih";
              return [formatRupiah(Number(value ?? 0)), label];
            }}
          />
          <Legend
            wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }}
            formatter={(value) => {
              if (value === "omzetExPpn") return "Omzet ex-PPN";
              if (value === "modalDanFee") return "Modal + Fee";
              return "Margin Bersih";
            }}
          />
          <Bar
            dataKey="omzetExPpn"
            fill="#0F172A"
            radius={[3, 3, 0, 0]}
            maxBarSize={26}
          />
          <Bar
            dataKey="modalDanFee"
            fill="#CBD5E1"
            radius={[3, 3, 0, 0]}
            maxBarSize={26}
          />
          <Bar
            dataKey="marginBersih"
            fill="#059669"
            radius={[3, 3, 0, 0]}
            maxBarSize={26}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
