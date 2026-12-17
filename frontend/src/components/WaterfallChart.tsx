import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { WaterfallStep } from "../types";

interface WaterfallChartProps {
  steps: WaterfallStep[];
}

interface ChartPoint {
  label: string;
  spacer: number;
  amount: number;
  color: string;
  displayText: string;
  rawValue: number;
}

export function WaterfallChart({ steps }: WaterfallChartProps) {
  if (!steps.length) return null;

  let running = 0;
  const data: ChartPoint[] = steps.map((step) => {
    if (step.step_type === "absolute" || step.step_type === "total") {
      running = step.value;
      return {
        label: step.label,
        spacer: 0,
        amount: Math.max(0, step.value),
        color: step.step_type === "absolute" ? "#0F4C81" : "#374151",
        displayText: step.display_text,
        rawValue: step.value,
      };
    }

    const start = running;
    running = running + step.value;
    const isPositive = step.value >= 0;
    const bottom = Math.max(0, isPositive ? start : running);
    const height = Math.abs(step.value);

    return {
      label: step.label,
      spacer: bottom,
      amount: height,
      color: isPositive ? "#0F4C81" : "#BE123C",
      displayText: step.display_text,
      rawValue: step.value,
    };
  });

  return (
    <div className="tabular-nums h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 24, right: 12, left: 4, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "#4B5563", fontSize: 12 }}
            axisLine={{ stroke: "#E5E7EB" }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "#6B7280", fontSize: 11 }}
            axisLine={false}
            tickLine={false}
            tickFormatter={(val: number) => val.toLocaleString("en-US")}
          />
          <Tooltip
            cursor={{ fill: "rgba(15, 76, 129, 0.05)" }}
            contentStyle={{
              backgroundColor: "#FFFFFF",
              borderColor: "#E5E7EB",
              borderRadius: "8px",
              color: "#111827",
              fontSize: "12px",
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.06)",
            }}
            formatter={(_val: number, _name: string, props: { payload?: ChartPoint }) => [
              props.payload?.displayText ?? "",
              "Số lượng (SP)",
            ]}
          />
          <Bar dataKey="spacer" stackId="wf" fill="transparent" isAnimationActive={false} />
          <Bar dataKey="amount" stackId="wf" radius={[4, 4, 0, 0]}>
            {data.map((entry, idx) => (
              <Cell key={`cell-${idx}`} fill={entry.color} />
            ))}
            <LabelList
              dataKey="displayText"
              position="top"
              fill="#111827"
              fontSize={11}
              fontWeight={600}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
