import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Hand } from "lucide-react";

export const Route = createFileRoute("/app/dictionary")({ component: DictionaryPage });

const cats = ["Alphabet", "Numbers", "Common Words", "Medical", "Emergency", "Education"];
const items = [
  { w: "Hello", ex: "Hello, nice to meet you.", diff: "Easy" },
  { w: "Thank you", ex: "Thank you very much.", diff: "Easy" },
  { w: "Doctor", ex: "Please call the doctor.", diff: "Medium" },
  { w: "Emergency", ex: "This is an emergency.", diff: "Medium" },
  { w: "University", ex: "I study at university.", diff: "Hard" },
  { w: "Water", ex: "May I have some water?", diff: "Easy" },
  { w: "Help", ex: "I need help, please.", diff: "Easy" },
  { w: "Family", ex: "This is my family.", diff: "Medium" },
];

function DictionaryPage() {
  return (
    <div>
      <PageHeader title="Gesture Dictionary" description="Learn signs with 3D references and usage examples." />
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Input placeholder="Search gestures…" className="max-w-sm"/>
          <Tabs defaultValue={cats[0]}><TabsList>{cats.map((c) => <TabsTrigger key={c} value={c}>{c}</TabsTrigger>)}</TabsList></Tabs>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((it) => (
            <Card key={it.w} className="group overflow-hidden transition-all hover:border-primary/40 hover:shadow-[var(--shadow-glow)]">
              <div className="grid aspect-square place-items-center bg-gradient-to-br from-[oklch(0.72_0.17_250_/_0.15)] to-[oklch(0.82_0.14_200_/_0.15)]">
                <div className="grid h-24 w-24 place-items-center rounded-2xl bg-gradient-to-br from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white shadow-[var(--shadow-glow)] transition-transform group-hover:scale-110">
                  <Hand className="h-10 w-10"/>
                </div>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold">{it.w}</h3>
                  <Badge variant={it.diff === "Easy" ? "secondary" : it.diff === "Medium" ? "outline" : "default"} className="text-xs">{it.diff}</Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">"{it.ex}"</p>
              </div>
            </Card>
          ))}
        </div>
      </Card>
    </div>
  );
}
