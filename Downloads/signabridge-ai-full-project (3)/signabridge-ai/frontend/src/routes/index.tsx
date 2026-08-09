import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  Activity, Brain, Globe2, Camera, Mic, PlayCircle,
  Smile, Volume2, WifiOff, Zap, ChevronRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";

export const Route = createFileRoute("/")({ component: Landing });

const features = [
  { icon: Zap, title: "Real-time Translation", desc: "Sub-100ms latency from gesture to speech." },
  { icon: Brain, title: "AI Grammar Correction", desc: "LLM refines raw signs into natural sentences." },
  { icon: Volume2, title: "Text-to-Speech", desc: "Studio-grade neural voices in 30+ languages." },
  { icon: Camera, title: "Any Camera Works", desc: "Just a webcam or phone — no wearables required." },
  { icon: Globe2, title: "Multi-language Support", desc: "ASL, BSL, ISL and regional dialects." },
  { icon: Smile, title: "Expression Awareness", desc: "Reads facial cues for tone and emotion." },
  { icon: WifiOff, title: "On-device Inference", desc: "Runs locally in the browser — works offline." },
  { icon: Activity, title: "Live Analytics", desc: "Accuracy, usage, and confidence dashboards." },
];

const steps = [
  { n: 1, t: "Enable Camera", d: "Grant camera access — no hardware needed." },
  { n: 2, t: "Sign Naturally", d: "Vision AI tracks your hands, face and pose." },
  { n: 3, t: "AI Detects Gesture", d: "Neural model classifies each sign live." },
  { n: 4, t: "Grammar Correction", d: "LLM builds grammatically perfect sentences." },
  { n: 5, t: "Human Speech", d: "Natural voice output plays instantly." },
];

const testimonials = [
  { name: "Dr. Amelia Chen", role: "Neurologist, Stanford Health", quote: "SignAI has fundamentally changed how I communicate with my deaf patients. The accuracy is uncanny." },
  { name: "Marcus Reid", role: "ASL Instructor", quote: "It preserves the nuance of sign language while giving a natural voice. Genuinely revolutionary." },
  { name: "Priya Shah", role: "Accessibility Lead, Nova Labs", quote: "The proper-noun reconstruction alone is worth it. It just works." },
];

const faqs = [
  { q: "Which sign languages are supported?", a: "ASL, BSL, ISL, LSF, DGS and 12 regional dialects — with quarterly additions." },
  { q: "Do I need internet?", a: "No. On-device inference runs fully offline. Cloud sync is optional." },
  { q: "How accurate is the translation?", a: "98.7% top-1 accuracy on our benchmark of 12,000 gestures." },
  { q: "What's battery life?", a: "14 hours of active use, 5 days on standby. USB-C fast charge." },
  { q: "Is my data private?", a: "All signing data is processed on-device by default. End-to-end encryption for cloud sync." },
];

export default function Landing() {
  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-border/50 glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3">
          <Logo />
          <nav className="hidden items-center gap-8 md:flex">
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground">Features</a>
            <a href="#how" className="text-sm text-muted-foreground hover:text-foreground">How it works</a>
            <a href="#faq" className="text-sm text-muted-foreground hover:text-foreground">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/auth/login"><Button variant="ghost" size="sm">Sign in</Button></Link>
            <Link to="/app"><Button size="sm" className="bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white">Open App</Button></Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 grid-bg opacity-40" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[600px]" style={{ background: "var(--gradient-hero)" }} />
        <div className="relative mx-auto max-w-7xl px-6 pb-24 pt-20 md:pt-32">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mx-auto max-w-4xl text-center">
            <Badge variant="secondary" className="mb-6 gap-2 rounded-full border border-border/60 px-3 py-1 text-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[oklch(0.78_0.15_220)] animate-pulse-glow" />
              Now shipping v2.0 — offline inference
            </Badge>
            <h1 className="text-balance text-5xl font-semibold tracking-tight md:text-7xl">
              AI <span className="gradient-text">Smart Sign Language</span> Translator
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-balance text-lg text-muted-foreground md:text-xl">
              Real-time camera-based translation of sign language and facial expressions into natural speech.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <Link to="/app/camera">
                <Button size="lg" className="gap-2 bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white shadow-[0_0_40px_-8px_oklch(0.78_0.15_220_/_0.7)]">
                  <PlayCircle className="h-4 w-4" /> Try Camera Demo
                </Button>
              </Link>
              <Link to="/app">
                <Button size="lg" variant="outline" className="gap-2">
                  <Camera className="h-4 w-4" /> Open Dashboard
                </Button>
              </Link>
            </div>
          </motion.div>

          {/* Animated illustration: camera → AI → speech */}
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 0.2 }} className="mx-auto mt-16 max-w-5xl">
            <Card className="glass relative overflow-hidden p-8 md:p-12">
              <div className="grid items-center gap-8 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
                <PipelineNode icon={Camera} label="Camera" sub="Any webcam" />
                <Arrow />
                <PipelineNode icon={Brain} label="Vision AI" sub="Pose + LLM" highlight />
                <Arrow />
                <PipelineNode icon={Mic} label="Human Speech" sub="Neural TTS" />
              </div>
              <LiveWaveform />
            </Card>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">Built for real conversations</h2>
          <p className="mt-4 text-muted-foreground">Every feature engineered for accuracy, speed, and grace.</p>
        </div>
        <div className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f, i) => (
            <motion.div key={f.title} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.05 }}>
              <Card className="group h-full p-6 transition-all hover:border-primary/40 hover:shadow-[var(--shadow-glow)]">
                <div className="mb-4 inline-grid h-10 w-10 place-items-center rounded-lg bg-gradient-to-br from-[oklch(0.72_0.17_250_/_0.2)] to-[oklch(0.82_0.14_200_/_0.2)] text-[oklch(0.82_0.14_200)]">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
              </Card>
            </motion.div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="border-y border-border/50 bg-card/30">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">How it works</h2>
            <p className="mt-4 text-muted-foreground">From gesture to voice in five graceful steps.</p>
          </div>
          <div className="relative mt-16">
            <div className="absolute left-4 top-0 h-full w-px bg-gradient-to-b from-transparent via-border to-transparent md:left-1/2" />
            <div className="space-y-8">
              {steps.map((s, i) => (
                <motion.div key={s.n} initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }}
                  className={`relative flex items-start gap-6 md:w-1/2 ${i % 2 ? "md:ml-auto md:pl-12" : "md:pr-12 md:text-right"}`}>
                  <div className={`absolute top-2 grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-xs font-semibold text-white shadow-[0_0_20px_-4px_oklch(0.78_0.15_220)] ${i % 2 ? "md:-left-4" : "md:-right-4 md:left-auto"} left-0`}>{s.n}</div>
                  <Card className="ml-14 flex-1 p-5 md:ml-0">
                    <h3 className="font-semibold">{s.t}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{s.d}</p>
                  </Card>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="mx-auto max-w-7xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">Loved by professionals</h2>
        </div>
        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {testimonials.map((t) => (
            <Card key={t.name} className="glass p-6">
              <p className="text-sm leading-relaxed">"{t.quote}"</p>
              <div className="mt-6 flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-gradient-to-br from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)]" />
                <div>
                  <div className="text-sm font-semibold">{t.name}</div>
                  <div className="text-xs text-muted-foreground">{t.role}</div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-3xl px-6 py-24">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">Questions</h2>
        </div>
        <Accordion type="single" collapsible className="mt-12">
          {faqs.map((f) => (
            <AccordionItem key={f.q} value={f.q}>
              <AccordionTrigger className="text-left">{f.q}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-7xl px-6 pb-24">
        <Card className="relative overflow-hidden p-12 text-center">
          <div className="pointer-events-none absolute inset-0" style={{ background: "var(--gradient-glow)" }} />
          <div className="relative">
            <h2 className="text-4xl font-semibold tracking-tight md:text-5xl">Give voice to every gesture</h2>
            <p className="mx-auto mt-4 max-w-lg text-muted-foreground">Start translating in under a minute.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/auth/register"><Button size="lg" className="bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white">Create account <ChevronRight className="ml-1 h-4 w-4" /></Button></Link>
              <Link to="/app"><Button size="lg" variant="outline">Explore dashboard</Button></Link>
            </div>
          </div>
        </Card>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50">
        <div className="mx-auto max-w-7xl px-6 py-12">
          <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
            <div>
              <Logo />
              <p className="mt-3 max-w-sm text-sm text-muted-foreground">Giving voice to every gesture. Built with love for the deaf and hard-of-hearing community.</p>
            </div>
            <div className="grid grid-cols-3 gap-8 text-sm">
              <div><div className="font-semibold">Product</div><ul className="mt-3 space-y-2 text-muted-foreground"><li>Features</li><li>Pricing</li><li>Camera App</li></ul></div>
              <div><div className="font-semibold">Company</div><ul className="mt-3 space-y-2 text-muted-foreground"><li>About</li><li>Blog</li><li>Careers</li></ul></div>
              <div><div className="font-semibold">Legal</div><ul className="mt-3 space-y-2 text-muted-foreground"><li>Privacy</li><li>Terms</li><li>Security</li></ul></div>
            </div>
          </div>
          <div className="mt-10 border-t border-border/50 pt-6 text-xs text-muted-foreground">© 2026 SignAI. All rights reserved.</div>
        </div>
      </footer>
    </div>
  );
}

function PipelineNode({ icon: Icon, label, sub, highlight = false }: { icon: any; label: string; sub: string; highlight?: boolean }) {
  return (
    <div className="flex flex-col items-center text-center">
      <div className={`relative grid h-20 w-20 place-items-center rounded-2xl border border-border/60 ${highlight ? "bg-gradient-to-br from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] shadow-[0_0_40px_-8px_oklch(0.78_0.15_220)]" : "bg-card"}`}>
        <Icon className={`h-8 w-8 ${highlight ? "text-white" : "text-[oklch(0.82_0.14_200)]"}`} />
        {highlight && <div className="absolute inset-0 animate-pulse-glow rounded-2xl bg-[oklch(0.78_0.15_220_/_0.2)]" />}
      </div>
      <div className="mt-3 text-sm font-semibold">{label}</div>
      <div className="text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

function Arrow() {
  return (
    <div className="hidden items-center md:flex">
      <motion.div animate={{ x: [0, 8, 0] }} transition={{ duration: 1.5, repeat: Infinity }}>
        <ChevronRight className="h-5 w-5 text-muted-foreground" />
      </motion.div>
    </div>
  );
}

function LiveWaveform() {
  return (
    <div className="mt-8 flex h-12 items-center justify-center gap-1">
      {Array.from({ length: 40 }).map((_, i) => (
        <motion.div key={i} className="w-1 rounded-full bg-gradient-to-t from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)]"
          animate={{ height: [8, 24 + (i % 5) * 6, 8] }}
          transition={{ duration: 1 + (i % 3) * 0.2, repeat: Infinity, delay: i * 0.04 }} />
      ))}
    </div>
  );
}
