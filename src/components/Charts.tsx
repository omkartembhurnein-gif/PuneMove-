"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const tooltipStyle = {
  contentStyle: { background: "#10142b", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 12, color: "#fff", fontSize: 12 },
  labelStyle: { color: "#9fb4cf" },
  itemStyle: { color: "#fff" },
};
const axis = { stroke: "rgba(255,255,255,0.35)", fontSize: 11 };

export function TrafficAreaChart({ data, currentHour }: { data: { hour: number; index: number }[]; currentHour: number }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ left: -20, right: 10, top: 10 }}>
        <defs>
          <linearGradient id="trafficFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f26522" stopOpacity={0.6} />
            <stop offset="100%" stopColor="#f26522" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="hour" tick={axis} tickFormatter={(h) => `${h}h`} interval={2} />
        <YAxis tick={axis} domain={[0, 100]} />
        <Tooltip {...tooltipStyle} formatter={(v) => [`${v}/100`, "Congestion index"]} labelFormatter={(h) => `${h}:00 IST`} />
        <ReferenceLine x={currentHour} stroke="#38f2ff" strokeDasharray="4 4" label={{ value: "now", fill: "#38f2ff", fontSize: 11, position: "top" }} />
        <Area type="monotone" dataKey="index" stroke="#f26522" strokeWidth={2.5} fill="url(#trafficFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CrowdLineChart({ data, currentHour }: { data: { hour: number; purple: number; aqua: number }[]; currentHour: number }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <AreaChart data={data} margin={{ left: -20, right: 10, top: 10 }}>
        <defs>
          <linearGradient id="pFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b0479a" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#b0479a" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id="aFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1ba3c6" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#1ba3c6" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="hour" tick={axis} tickFormatter={(h) => `${h}h`} interval={2} />
        <YAxis tick={axis} domain={[0, 100]} />
        <Tooltip {...tooltipStyle} labelFormatter={(h) => `${h}:00 IST`} />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <ReferenceLine x={currentHour} stroke="#38f2ff" strokeDasharray="4 4" />
        <ReferenceLine y={66} stroke="#ff7a7a" strokeDasharray="2 6" label={{ value: "High", fill: "#ff7a7a", fontSize: 10, position: "right" }} />
        <ReferenceLine y={36} stroke="#ffd166" strokeDasharray="2 6" label={{ value: "Medium", fill: "#ffd166", fontSize: 10, position: "right" }} />
        <Area type="monotone" dataKey="purple" name="Purple Line" stroke="#b0479a" strokeWidth={2} fill="url(#pFill)" />
        <Area type="monotone" dataKey="aqua" name="Aqua Line" stroke="#1ba3c6" strokeWidth={2} fill="url(#aFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function CompareBars({ data, color = "#1ba3c6", unit = "", height = 200 }: { data: { name: string; value: number; fill?: string }[]; color?: string; unit?: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: -15, right: 10, top: 10 }}>
        <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
        <XAxis dataKey="name" tick={axis} interval={0} angle={-15} textAnchor="end" height={50} />
        <YAxis tick={axis} />
        <Tooltip {...tooltipStyle} formatter={(v) => [`${v}${unit}`, ""]} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
        <Bar dataKey="value" radius={[8, 8, 0, 0]}>
          {data.map((d, i) => (
            <Cell key={i} fill={d.fill ?? color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function RouteRadar({ series }: { series: { name: string; color: string; values: Record<string, number> }[] }) {
  const keys = ["Time", "Cost", "Green", "Crowd", "Access", "Safety"];
  const data = keys.map((k) => {
    const row: Record<string, string | number> = { metric: k };
    for (const s of series) row[s.name] = s.values[k] ?? 0;
    return row;
  });
  return (
    <ResponsiveContainer width="100%" height={280}>
      <RadarChart data={data} outerRadius="72%">
        <PolarGrid stroke="rgba(255,255,255,0.12)" />
        <PolarAngleAxis dataKey="metric" tick={{ fill: "rgba(255,255,255,0.7)", fontSize: 11 }} />
        <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
        {series.map((s) => (
          <Radar key={s.name} name={s.name} dataKey={s.name} stroke={s.color} fill={s.color} fillOpacity={0.18} strokeWidth={2} />
        ))}
        <Legend wrapperStyle={{ fontSize: 11 }} />
        <Tooltip {...tooltipStyle} />
      </RadarChart>
    </ResponsiveContainer>
  );
}

const PIE_COLORS = ["#f26522", "#1ba3c6", "#8e2c8c", "#2e9e44", "#1e88e5", "#ffd166", "#e0407f", "#38f2ff", "#b0479a", "#94a3b8"];

export function ReportPie({ data }: { data: { name: string; value: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <PieChart>
        <Pie data={data} dataKey="value" nameKey="name" innerRadius={55} outerRadius={90} paddingAngle={3} stroke="rgba(0,0,0,0.3)">
          {data.map((_, i) => (
            <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
          ))}
        </Pie>
        <Tooltip {...tooltipStyle} />
        <Legend wrapperStyle={{ fontSize: 11 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}

export function PrecipChart({ data }: { data: { time: string; precipProb: number; precip: number }[] }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <AreaChart data={data} margin={{ left: -25, right: 10, top: 5 }}>
        <defs>
          <linearGradient id="rainFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e88e5" stopOpacity={0.6} />
            <stop offset="100%" stopColor="#1e88e5" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <XAxis dataKey="time" tick={axis} interval={3} />
        <YAxis tick={axis} domain={[0, 100]} />
        <Tooltip {...tooltipStyle} formatter={(v, n) => [n === "precipProb" ? `${v}%` : `${v} mm`, n === "precipProb" ? "Rain probability" : "Rain"]} />
        <Area type="monotone" dataKey="precipProb" stroke="#1e88e5" strokeWidth={2} fill="url(#rainFill)" />
      </AreaChart>
    </ResponsiveContainer>
  );
}
