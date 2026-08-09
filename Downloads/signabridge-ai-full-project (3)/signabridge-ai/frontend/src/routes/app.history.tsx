import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Download, Heart, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/app/history")({ component: HistoryPage });

const rows = [
  { t: "Today · 12:04", lang: "EN", text: "My name is Alex. I study at Oxford University.", conf: 98.7, fav: true },
  { t: "Today · 11:22", lang: "EN", text: "Please call the doctor.", conf: 96.4 },
  { t: "Today · 10:15", lang: "ES", text: "Buenos días, ¿cómo estás?", conf: 94.1 },
  { t: "Yesterday · 18:41", lang: "EN", text: "Thank you very much for your help.", conf: 99.2, fav: true },
  { t: "Yesterday · 09:02", lang: "FR", text: "Je voudrais un café, s'il vous plaît.", conf: 92.8 },
];

function HistoryPage() {
  return (
    <div>
      <PageHeader title="Translation History" description="Search, replay, and export past translations."
        actions={<div className="flex gap-2"><Button variant="outline" onClick={() => toast.success("Exported PDF")}><Download className="mr-1.5 h-4 w-4"/>PDF</Button><Button variant="outline" onClick={() => toast.success("Exported CSV")}><Download className="mr-1.5 h-4 w-4"/>CSV</Button></div>} />
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Input placeholder="Search translations…" className="max-w-sm" />
          <Tabs defaultValue="all"><TabsList><TabsTrigger value="all">All</TabsTrigger><TabsTrigger value="fav">Favorites</TabsTrigger><TabsTrigger value="today">Today</TabsTrigger><TabsTrigger value="week">This week</TabsTrigger></TabsList></Tabs>
        </div>

        <ol className="mt-6 relative border-l border-border/60 pl-6">
          {rows.map((r, i) => (
            <li key={i} className="mb-6 last:mb-0">
              <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-gradient-to-br from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)]" />
              <div className="rounded-xl border border-border/60 bg-accent/20 p-4">
                <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
                  <span>{r.t}</span><Badge variant="outline">{r.lang}</Badge><span>· {r.conf}% confidence</span>
                  {r.fav && <Heart className="h-3 w-3 fill-rose-400 text-rose-400"/>}
                </div>
                <p className="text-base">{r.text}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="outline"><Play className="mr-1.5 h-3.5 w-3.5"/>Replay</Button>
                  <Button size="sm" variant="ghost"><Heart className="mr-1.5 h-3.5 w-3.5"/>Favorite</Button>
                  <Button size="sm" variant="ghost" className="text-destructive"><Trash2 className="mr-1.5 h-3.5 w-3.5"/>Delete</Button>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
