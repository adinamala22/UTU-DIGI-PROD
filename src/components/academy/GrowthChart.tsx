"use client";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 100000 ? 0 : 1)}K` : String(n));

export function GrowthChart({ points }: { points: { date: string; followers: number }[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer>
        <AreaChart data={points} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="grow" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--c-primary)" stopOpacity={0.55} />
              <stop offset="100%" stopColor="var(--c-primary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
          <XAxis dataKey="date" stroke="rgba(255,255,255,0.45)" tickLine={false} axisLine={false} fontSize={12} />
          <YAxis stroke="rgba(255,255,255,0.45)" tickLine={false} axisLine={false} fontSize={12} tickFormatter={k} width={44} domain={["dataMin - 5000", "auto"]} />
          <Tooltip
            contentStyle={{ background: "rgba(15,15,26,.95)", border: "1px solid rgba(255,255,255,.1)", borderRadius: 12 }}
            labelStyle={{ color: "#fff" }}
            formatter={(v) => [Number(v).toLocaleString("en-IN"), "Followers"]}
          />
          <Area type="monotone" dataKey="followers" stroke="var(--c-primary)" strokeWidth={3} fill="url(#grow)" dot={{ r: 4, fill: "var(--c-accent)", strokeWidth: 0 }} activeDot={{ r: 6 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
