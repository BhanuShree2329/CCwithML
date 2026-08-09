import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, StatCard } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { AreaChart, Area, BarChart, Bar, LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Activity, Clock, Percent, TrendingUp } from "lucide-react";
import { ProtectedRoute } from "@/components/protected-route";

export const Route = createFileRoute("/app/analytics")({ component: AnalyticsPage });

const acc = Array.from({ length: 30 }).map((_, i) => ({ d: i + 1, v: 93 + Math.random() * 6 }));
const usage = Array.from({ length: 30 }).map((_, i) => ({ d: i + 1, v: 30 + Math.random() * 90 }));
const speed = Array.from({ length: 30 }).map((_, i) => ({ d: i + 1, v: 80 + Math.random() * 40 }));
const err = Array.from({ length: 30 }).map((_, i) => ({ d: i + 1, v: Math.random() * 5 }));
const gestures = ["HELLO","THANK","YOU","WHAT","NAME","STUDY","WORK","HOME","EAT","GO"].map((g) => ({ g, v: Math.round(20 + Math.random() * 200) }));
const words = ["please","hello","name","help","thanks","yes","no","doctor","water","food"].map((w) => ({ w, v: Math.round(50 + Math.random() * 200) }));

function AnalyticsPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <AnalyticsPageContent />
    </ProtectedRoute>
  );
}

function AnalyticsPageContent() {
  return (
    <div>
      <PageHeader title="Analytics" description="Model performance and usage insights across the last 30 days." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Avg Accuracy" value="97.4%" hint="+0.6% vs last month" icon={<Percent className="h-4 w-4"/>} tone="success"/>
        <StatCard label="Avg Latency" value="91ms" hint="Sub-100ms" icon={<Clock className="h-4 w-4"/>}/>
        <StatCard label="Sessions" value="238" hint="Last 30 days" icon={<Activity className="h-4 w-4"/>}/>
        <StatCard label="Error Rate" value="1.3%" hint="-0.4% vs prior" icon={<TrendingUp className="h-4 w-4"/>} tone="success"/>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <ChartCard title="Recognition Accuracy" data={acc} color="oklch(0.82 0.14 200)" domain={[85, 100]} kind="area" />
        <ChartCard title="Daily Usage (min)" data={usage} color="oklch(0.72 0.17 250)" kind="bar" />
        <ChartCard title="Translation Speed (ms)" data={speed} color="oklch(0.72 0.16 190)" kind="line" />
        <ChartCard title="Error Rate (%)" data={err} color="oklch(0.65 0.24 22)" kind="area" />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Most Frequent Gestures</h3>
          <div className="h-72"><ResponsiveContainer><BarChart data={gestures} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.06)"/>
            <XAxis type="number" hide/><YAxis dataKey="g" type="category" tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)" />
            <Tooltip contentStyle={{ background: "oklch(0.2 0.022 250)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12 }}/>
            <Bar dataKey="v" fill="oklch(0.78 0.15 220)" radius={[0,8,8,0]}/></BarChart></ResponsiveContainer></div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Confusion Matrix</h3>
          <div className="grid grid-cols-6 gap-1 text-[10px]">
            {Array.from({ length: 36 }).map((_, i) => {
              const val = i % 7 === 0 ? 0.85 + Math.random() * 0.13 : Math.random() * 0.15;
              return <div key={i} className="grid aspect-square place-items-center rounded font-mono text-white" style={{ background: `oklch(0.5 0.15 220 / ${val})` }}>{(val * 100).toFixed(0)}</div>;
            })}
          </div>
          <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground"><span>Longest conversation</span><span className="font-mono">14 min · 82 signs</span></div>
        </Card>
      </div>
      <Card className="mt-4 p-5">
        <h3 className="mb-4 font-semibold">Most Used Words</h3>
        <div className="h-56"><ResponsiveContainer><BarChart data={words}>
          <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.06)"/>
          <XAxis dataKey="w" tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)"/>
          <YAxis tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)"/>
          <Tooltip contentStyle={{ background: "oklch(0.2 0.022 250)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12 }}/>
          <Bar dataKey="v" fill="oklch(0.72 0.16 190)" radius={[8,8,0,0]}/></BarChart></ResponsiveContainer></div>
      </Card>
    </div>
  );
}

function ChartCard({ title, data, color, domain, kind }: { title: string; data: any[]; color: string; domain?: [number, number]; kind: "area" | "bar" | "line" }) {
  return (
    <Card className="p-5">
      <h3 className="mb-4 font-semibold">{title}</h3>
      <div className="h-56"><ResponsiveContainer>
        {kind === "area" ? (
          <AreaChart data={data}>
            <defs><linearGradient id={title} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.5}/><stop offset="100%" stopColor={color} stopOpacity={0}/></linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.06)"/>
            <XAxis dataKey="d" tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 11 }} stroke="oklch(1 0 0 / 0.08)"/>
            <YAxis domain={domain as any} tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 11 }} stroke="oklch(1 0 0 / 0.08)"/>
            <Tooltip contentStyle={{ background: "oklch(0.2 0.022 250)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12 }}/>
            <Area type="monotone" dataKey="v" stroke={color} strokeWidth={2} fill={`url(#${title})`}/>
          </AreaChart>
        ) : kind === "bar" ? (
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.06)"/>
            <XAxis dataKey="d" tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 11 }} stroke="oklch(1 0 0 / 0.08)"/>
            <YAxis tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 11 }} stroke="oklch(1 0 0 / 0.08)"/>
            <Tooltip contentStyle={{ background: "oklch(0.2 0.022 250)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12 }}/>
            <Bar dataKey="v" fill={color} radius={[6,6,0,0]}/>
          </BarChart>
        ) : (
          <LineChart data={data}>
            <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.06)"/>
            <XAxis dataKey="d" tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 11 }} stroke="oklch(1 0 0 / 0.08)"/>
            <YAxis tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 11 }} stroke="oklch(1 0 0 / 0.08)"/>
            <Tooltip contentStyle={{ background: "oklch(0.2 0.022 250)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12 }}/>
            <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={false}/>
          </LineChart>
        )}
      </ResponsiveContainer></div>
    </Card>
  );
}
