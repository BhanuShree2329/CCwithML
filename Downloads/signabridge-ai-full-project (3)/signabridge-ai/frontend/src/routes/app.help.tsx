import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Bug, Mail, Play } from "lucide-react";

export const Route = createFileRoute("/app/help")({ component: HelpPage });

const faqs = [
  { q: "How do I enable the camera?", a: "Open the Camera Translation page and click Start. Grant browser camera permission when prompted." },
  { q: "Which sign languages are supported?", a: "ASL, BSL, ISL, LSF, DGS and 12 regional dialects." },
  { q: "Does it work offline?", a: "Yes — vision models run on-device in the browser. Enable Offline Mode in Settings." },
  { q: "How do I improve accuracy?", a: "Use even lighting, keep hands and face in frame, and add samples via the Dataset page." },
];

function HelpPage() {
  return (
    <div>
      <PageHeader title="Help & Support" description="Documentation, tutorials, and ways to reach us." />
      <div className="grid gap-4 md:grid-cols-3">
        {[
          { icon: Play, t: "Tutorial Videos", d: "Get started in 5 minutes" },
          { icon: Mail, t: "Contact Support", d: "support@signai.app" },
          { icon: Bug, t: "Bug Report", d: "Help us make it better" },
        ].map((c) => (
          <Card key={c.t} className="p-5 transition-all hover:border-primary/40">
            <c.icon className="h-6 w-6 text-[oklch(0.82_0.14_200)]"/>
            <h3 className="mt-3 font-semibold">{c.t}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{c.d}</p>
            <Button variant="outline" size="sm" className="mt-4">Open</Button>
          </Card>
        ))}
      </div>
      <Card className="mt-6 p-6">
        <h3 className="mb-4 font-semibold">Frequently asked</h3>
        <Accordion type="single" collapsible>
          {faqs.map((f) => (
            <AccordionItem key={f.q} value={f.q}>
              <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Card>
    </div>
  );
}
