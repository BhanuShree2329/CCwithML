import { createFileRoute } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { PageHeader, StatCard } from "@/components/page-header";
import { Activity, Camera, Clock, Hand, MessageSquare, Smile, Target, Video } from "lucide-react";
import { AreaChart, Area, LineChart, Line, BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, CartesianGrid } from "recharts";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/app/")({ component: DashboardHome });

const usage = Array.from({ length: 14 }).map((_, i) => ({ d: `D${i+1}`, v: 40 + Math.round(Math.random() * 60) }));
const accuracy = Array.from({ length: 12 }).map((_, i) => ({ d: `W${i+1}`, v: 92 + Math.round(Math.random() * 7) }));
const perDay = Array.from({ length: 7 }).map((_, i) => ({ d: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i], v: 80 + Math.round(Math.random() * 140) }));
const activity = [
  { t: "2 min ago", msg: "Translated \"My name is Alex.\"", tag: "translation" },
  { t: "12 min ago", msg: "Model v2.3.1 deployed", tag: "model" },
  { t: "1 hr ago", msg: "Camera session started (720p)", tag: "camera" },
  { t: "3 hr ago", msg: "Dataset uploaded (240 samples)", tag: "dataset" },
];

function DashboardHome() {
  return (
    <div>
      <PageHeader title="Dashboard" description="Real-time overview of your camera translation sessions." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Camera" value={<span className="text-emerald-400">Ready</span>} hint="Front, 720p @ 30fps" icon={<Camera className="h-4 w-4"/>} tone="success" />
        <StatCard label="Session Length" value="42 min" hint="Today" icon={<Video className="h-4 w-4"/>} />
        <StatCard label="Current Gesture" value="HELLO" hint="Confidence 98.7%" icon={<Hand className="h-4 w-4"/>} />
        <StatCard label="Words Detected" value="1,284" hint="+124 today" icon={<MessageSquare className="h-4 w-4"/>} />
        <StatCard label="Today's Translations" value="42" hint="8 conversations" icon={<Activity className="h-4 w-4"/>} />
        <StatCard label="Latency" value="87ms" hint="Sub-100ms target" icon={<Clock className="h-4 w-4"/>} tone="success"/>
        <StatCard label="Model Accuracy" value="98.7%" hint="v2.3.1" icon={<Target className="h-4 w-4"/>} />
        <StatCard label="Expression" value="Focused" hint="Neutral · Happy" icon={<Smile className="h-4 w-4"/>} tone="success"/>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between"><h3 className="font-semibold">Daily Usage</h3><Badge variant="outline">Last 14 days</Badge></div>
          <div className="h-64">
            <ResponsiveContainer><AreaChart data={usage}>
              <defs><linearGradient id="g1" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="oklch(0.82 0.14 200)" stopOpacity={0.5}/><stop offset="100%" stopColor="oklch(0.72 0.17 250)" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.06)" />
              <XAxis dataKey="d" tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)" />
              <YAxis tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)" />
              <Tooltip contentStyle={{ background: "oklch(0.2 0.022 250)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12 }} />
              <Area type="monotone" dataKey="v" stroke="oklch(0.82 0.14 200)" strokeWidth={2} fill="url(#g1)" />
            </AreaChart></ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Accuracy Trend</h3>
          <div className="h-64">
            <ResponsiveContainer><LineChart data={accuracy}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.06)"/>
              <XAxis dataKey="d" tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)" />
              <YAxis domain={[85, 100]} tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)" />
              <Tooltip contentStyle={{ background: "oklch(0.2 0.022 250)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12 }} />
              <Line type="monotone" dataKey="v" stroke="oklch(0.72 0.17 250)" strokeWidth={2} dot={false} />
            </LineChart></ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h3 className="mb-4 font-semibold">Translations Per Day</h3>
          <div className="h-64">
            <ResponsiveContainer><BarChart data={perDay}>
              <CartesianGrid strokeDasharray="3 3" stroke="oklch(1 0 0 / 0.06)"/>
              <XAxis dataKey="d" tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)" />
              <YAxis tick={{ fill: "oklch(0.68 0.02 250)", fontSize: 12 }} stroke="oklch(1 0 0 / 0.08)" />
              <Tooltip contentStyle={{ background: "oklch(0.2 0.022 250)", border: "1px solid oklch(1 0 0 / 0.1)", borderRadius: 12 }} />
              <Bar dataKey="v" fill="oklch(0.78 0.15 220)" radius={[8,8,0,0]} />
            </BarChart></ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Recent Activity</h3>
          <ul className="space-y-3">
            {activity.map((a, i) => (
              <li key={i} className="flex items-start gap-3">
                <div className="mt-1.5 h-2 w-2 rounded-full bg-gradient-to-br from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)]"/>
                <div className="min-w-0 flex-1">
                  <div className="text-sm">{a.msg}</div>
                  <div className="text-xs text-muted-foreground">{a.t}</div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
