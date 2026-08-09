import { createFileRoute } from "@tanstack/react-router";
import { PageHeader, StatCard } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Brain, RotateCcw, Rocket, Upload } from "lucide-react";
import { toast } from "sonner";
import { ProtectedRoute } from "@/components/protected-route";

export const Route = createFileRoute("/app/model")({ component: ModelPage });

const models = [
  { v: "v2.3.1", acc: 98.7, active: true, date: "Jul 12, 2026" },
  { v: "v2.2.0", acc: 97.2, active: false, date: "Jun 21, 2026" },
  { v: "v2.1.0", acc: 96.4, active: false, date: "May 30, 2026" },
];

function ModelPage() {
  return (
    <ProtectedRoute allowedRoles={["admin"]}>
      <ModelPageContent />
    </ProtectedRoute>
  );
}

function ModelPageContent() {
  return (
    <div>
      <PageHeader title="Model Management" description="Train, evaluate, and deploy translation models."
        actions={<div className="flex gap-2"><Button variant="outline" onClick={() => toast.success("Dataset uploaded")}><Upload className="mr-1.5 h-4 w-4"/>Upload Dataset</Button><Button className="bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white" onClick={() => toast.success("Training started")}><Brain className="mr-1.5 h-4 w-4"/>Train Model</Button></div>}/>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Accuracy" value="98.7%" hint="Top-1" tone="success"/>
        <StatCard label="Precision" value="97.9%"/>
        <StatCard label="Recall" value="98.1%"/>
        <StatCard label="F1 Score" value="98.0%" tone="success"/>
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-start justify-between">
            <div><div className="text-xs uppercase text-muted-foreground">Current Model</div><h3 className="mt-1 text-xl font-semibold">SignAI Core v2.3.1</h3><p className="mt-1 text-sm text-muted-foreground">Last trained Jul 12, 2026 · 128,412 samples · 42 min</p></div>
            <Badge className="bg-emerald-500/20 text-emerald-400">Deployed</Badge>
          </div>
          <div className="mt-6 space-y-3">
            <div><div className="mb-1 flex justify-between text-sm"><span className="text-muted-foreground">Training</span><span>100%</span></div><Progress value={100} /></div>
            <div><div className="mb-1 flex justify-between text-sm"><span className="text-muted-foreground">Validation</span><span>98.7%</span></div><Progress value={98.7} /></div>
            <div><div className="mb-1 flex justify-between text-sm"><span className="text-muted-foreground">Deployment</span><span>Live</span></div><Progress value={100} /></div>
          </div>
          <div className="mt-6 flex gap-2">
            <Button variant="outline"><Brain className="mr-1.5 h-4 w-4"/>Evaluate</Button>
            <Button variant="outline"><Rocket className="mr-1.5 h-4 w-4"/>Deploy</Button>
            <Button variant="outline"><RotateCcw className="mr-1.5 h-4 w-4"/>Rollback</Button>
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Model Comparison</h3>
          <ul className="space-y-3">
            {models.map((m) => (
              <li key={m.v} className="flex items-center justify-between rounded-lg border border-border/60 bg-accent/30 p-3">
                <div><div className="text-sm font-medium">{m.v} {m.active && <Badge className="ml-2 bg-emerald-500/20 text-emerald-400">Active</Badge>}</div><div className="text-xs text-muted-foreground">{m.date}</div></div>
                <div className="text-right"><div className="font-mono text-sm">{m.acc}%</div></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
