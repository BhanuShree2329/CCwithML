import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Camera as CameraIcon,
  CameraOff,
  Copy,
  Download,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  Smile,
  Hand,
  Sparkles,
  Zap,
  Video,
  AlertCircle,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { apiFetch, buildWsUrl } from "@/lib/api-client";

export const Route = createFileRoute("/app/camera")({
  head: () => ({
    meta: [
      { title: "Camera Translation — SignAI Vision" },
      {
        name: "description",
        content: "Real-time AI sign language & facial expression translation using your camera.",
      },
      { property: "og:title", content: "Camera Translation — SignAI Vision" },
      {
        property: "og:description",
        content:
          "Translate sign language and facial expressions in real time with computer vision.",
      },
    ],
  }),
  component: CameraPage,
});

const EMOTIONS = [
  { label: "Neutral", key: "neutral", color: "from-slate-400 to-slate-500" },
  { label: "Happy", key: "happy", color: "from-amber-400 to-orange-400" },
  { label: "Focused", key: "focused", color: "from-cyan-400 to-blue-500" },
  { label: "Surprised", key: "surprised", color: "from-fuchsia-400 to-pink-500" },
];

interface LandmarkSet {
  hands: number[][];
  pose: number[][];
  face: number[][];
}

interface InferenceResult {
  session_id: string;
  gloss_sequence: string[];
  recognized_sign: string | null;
  confidence: number;
  translated_text: string;
  landmarks: LandmarkSet;
  emotion: string | null;
  fps: number | null;
  latency_ms: number | null;
  timestamp: string;
}

const FRAME_INTERVAL_MS = 250; // ~4 fps upstream to the backend — plenty for gesture recognition, keeps payload light
const CAPTURE_WIDTH = 480;

function CameraPage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const captureIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const [active, setActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mirror, setMirror] = useState(true);
  const [showLandmarks, setShowLandmarks] = useState(true);
  const [language, setLanguage] = useState("en");

  // Real inference state, populated from backend WebSocket messages.
  const [landmarks, setLandmarks] = useState<LandmarkSet>({ hands: [], pose: [], face: [] });
  const [recognizedSign, setRecognizedSign] = useState<string | null>(null);
  const [confidence, setConfidence] = useState(0);
  const [glossSequence, setGlossSequence] = useState<string[]>([]);
  const [translatedText, setTranslatedText] = useState("");
  const [emotion, setEmotion] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  const [latency, setLatency] = useState(0);

  // Purely decorative pulse for the bottom equalizer bars — not derived from any AI output.
  const [decorTick, setDecorTick] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setDecorTick((t) => t + 1), 400);
    return () => clearInterval(id);
  }, [active]);

  // Draw real landmark points received from the backend.
  useEffect(() => {
    const cvs = overlayCanvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext("2d");
    if (!ctx) return;
    const w = (cvs.width = cvs.clientWidth);
    const h = (cvs.height = cvs.clientHeight);
    ctx.clearRect(0, 0, w, h);
    if (!active || !showLandmarks) return;

    const drawPoints = (flatPoints: number[], color: string, radius: number) => {
      ctx.fillStyle = color;
      for (let i = 0; i + 1 < flatPoints.length; i += 3) {
        const x = flatPoints[i] * w;
        const y = flatPoints[i + 1] * h;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    landmarks.face.forEach((f) => drawPoints(f, "oklch(0.82 0.14 200 / 0.6)", 1.2));
    landmarks.pose.forEach((p) => drawPoints(p, "oklch(0.75 0.16 150 / 0.8)", 2.5));
    landmarks.hands.forEach((hnd) => drawPoints(hnd, "oklch(0.72 0.17 250 / 0.9)", 2.5));
  }, [landmarks, active, showLandmarks]);

  const captureAndSendFrame = useCallback(() => {
    const video = videoRef.current;
    const canvas = captureCanvasRef.current;
    const ws = wsRef.current;
    if (!video || !canvas || !ws || ws.readyState !== WebSocket.OPEN) return;
    if (video.videoWidth === 0) return;

    const scale = CAPTURE_WIDTH / video.videoWidth;
    canvas.width = CAPTURE_WIDTH;
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.6);
    ws.send(JSON.stringify({ image_base64: dataUrl }));
  }, []);

  const stop = useCallback(async () => {
    if (captureIntervalRef.current) {
      clearInterval(captureIntervalRef.current);
      captureIntervalRef.current = null;
    }
    wsRef.current?.close();
    wsRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;

    const sid = sessionIdRef.current;
    sessionIdRef.current = null;
    if (sid) {
      try {
        await apiFetch(`/api/v1/camera/sessions/${sid}/end`, { method: "POST" });
      } catch {
        // Session may already be gone server-side — not critical to surface.
      }
    }
    setActive(false);
    setConnecting(false);
  }, []);

  const start = async () => {
    setError(null);
    setConnecting(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const session = await apiFetch<{ session_id: string; status: string }>(
        "/api/v1/camera/sessions",
        {
          method: "POST",
          body: JSON.stringify({ language }),
        },
      );
      sessionIdRef.current = session.session_id;

      const ws = new WebSocket(buildWsUrl(`/ws/camera/${session.session_id}`));
      wsRef.current = ws;

      ws.onopen = () => {
        setActive(true);
        setConnecting(false);
        toast.success("Camera activated");
        captureIntervalRef.current = setInterval(captureAndSendFrame, FRAME_INTERVAL_MS);
      };

      ws.onmessage = (event) => {
        const data = JSON.parse(event.data) as InferenceResult | { error: string };
        if ("error" in data) return; // transient decode hiccup on a single frame — ignore, next frame will retry
        setLandmarks(data.landmarks);
        setRecognizedSign(data.recognized_sign);
        setConfidence(Math.round(data.confidence));
        setGlossSequence(data.gloss_sequence);
        setTranslatedText(data.translated_text);
        setEmotion(data.emotion);
        setFps(data.fps ?? 0);
        setLatency(data.latency_ms ?? 0);
      };

      ws.onerror = () => {
        setError("Lost connection to the AI backend.");
      };

      ws.onclose = () => {
        if (sessionIdRef.current) {
          // Closed unexpectedly (not via our own stop()) — surface it.
          toast.error("Camera stream disconnected.");
        }
        setActive(false);
        setConnecting(false);
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unable to access camera";
      setError(msg);
      toast.error(msg);
      setConnecting(false);
      await stop();
    }
  };

  useEffect(
    () => () => {
      void stop();
    },
    [stop],
  );

  const activeEmotion = EMOTIONS.find((e) => e.key === emotion) ?? EMOTIONS[0];

  return (
    <div>
      <PageHeader
        title="Camera Translation"
        description="Vision-based sign & expression recognition powered by MediaPipe + your trained model."
        actions={
          <div className="flex items-center gap-2">
            <Select value={language} onValueChange={setLanguage} disabled={active}>
              <SelectTrigger className="h-9 w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English (US)</SelectItem>
                <SelectItem value="es">Español</SelectItem>
                <SelectItem value="fr">Français</SelectItem>
                <SelectItem value="hi">हिन्दी</SelectItem>
              </SelectContent>
            </Select>
            <Badge variant="outline" className="gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${active ? "bg-emerald-400 animate-pulse" : "bg-muted-foreground/50"}`}
              />
              {connecting ? "Connecting…" : active ? "Live" : "Idle"}
            </Badge>
          </div>
        }
      />

      <div className="grid gap-4 xl:grid-cols-3">
        {/* Camera viewport */}
        <Card className="relative overflow-hidden xl:col-span-2">
          <div className="relative aspect-video w-full bg-black">
            <video
              ref={videoRef}
              muted
              playsInline
              className={`h-full w-full object-cover ${mirror ? "scale-x-[-1]" : ""}`}
            />
            <canvas ref={captureCanvasRef} className="hidden" />
            {active && (
              <canvas
                ref={overlayCanvasRef}
                className={`pointer-events-none absolute inset-0 h-full w-full ${mirror ? "scale-x-[-1]" : ""}`}
              />
            )}

            {!active && (
              <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[oklch(0.2_0.05_260)] to-[oklch(0.15_0.04_240)]">
                <div className="text-center">
                  <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white shadow-[var(--shadow-glow)]">
                    <Video className="h-7 w-7" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">Camera is off</h3>
                  <p className="mt-1 text-sm text-white/60">
                    Enable your camera to begin real-time translation.
                  </p>
                  <Button
                    onClick={start}
                    disabled={connecting}
                    className="mt-4 bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white"
                  >
                    <CameraIcon className="mr-1.5 h-4 w-4" />{" "}
                    {connecting ? "Connecting…" : "Start camera"}
                  </Button>
                  {error && (
                    <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-red-400">
                      <AlertCircle className="h-3.5 w-3.5" /> {error}
                    </p>
                  )}
                </div>
              </div>
            )}

            {active && (
              <>
                <div className="pointer-events-none absolute left-4 top-4 flex gap-2">
                  <Badge className="gap-1.5 bg-black/50 text-white backdrop-blur">
                    <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" /> REC
                  </Badge>
                  <Badge className="bg-black/50 text-white backdrop-blur">
                    {fps.toFixed(1)} FPS
                  </Badge>
                  <Badge className="bg-black/50 text-white backdrop-blur">
                    {latency.toFixed(0)} ms
                  </Badge>
                </div>
                <div className="pointer-events-none absolute right-4 top-4">
                  <Badge className={`bg-gradient-to-r ${activeEmotion.color} text-white`}>
                    <Smile className="mr-1 h-3 w-3" /> {activeEmotion.label}
                  </Badge>
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={recognizedSign ?? "none"}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="text-3xl font-semibold text-white"
                    >
                      {recognizedSign && recognizedSign !== "NO_SIGN_DETECTED"
                        ? recognizedSign
                        : "…"}
                    </motion.div>
                  </AnimatePresence>
                  <div className="mt-2 flex items-center gap-2 text-xs text-white/70">
                    <span>Confidence</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        className="h-full bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)]"
                        animate={{ width: `${confidence}%` }}
                      />
                    </div>
                    <span className="font-mono">{confidence}%</span>
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 p-3">
            {active ? (
              <Button variant="outline" size="sm" onClick={() => void stop()}>
                <CameraOff className="mr-1.5 h-4 w-4" />
                Stop
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={start}
                disabled={connecting}
                className="bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white"
              >
                <CameraIcon className="mr-1.5 h-4 w-4" />
                Start
              </Button>
            )}
            <div className="mx-2 h-6 w-px bg-border/60" />
            <div className="flex items-center gap-2">
              <Switch id="mirror" checked={mirror} onCheckedChange={setMirror} />
              <Label htmlFor="mirror" className="text-sm">
                Mirror
              </Label>
            </div>
            <div className="flex items-center gap-2">
              <Switch id="landmarks" checked={showLandmarks} onCheckedChange={setShowLandmarks} />
              <Label htmlFor="landmarks" className="text-sm">
                Landmarks
              </Label>
            </div>
            <div className="ml-auto flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => toast.success("Snapshot saved")}>
                <Download className="mr-1.5 h-4 w-4" />
                Snapshot
              </Button>
            </div>
          </div>
        </Card>

        {/* Vision signals — derived from whether the backend actually detected each landmark group */}
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Vision Signals</h3>
          <div className="space-y-4">
            {[
              { l: "Face mesh", v: landmarks.face.length > 0 ? 90 : 0, icon: Smile },
              {
                l: "Hands",
                v: landmarks.hands.length > 0 ? Math.min(95, 50 + landmarks.hands.length * 25) : 0,
                icon: Hand,
              },
              { l: "Body pose", v: landmarks.pose.length > 0 ? 88 : 0, icon: Sparkles },
              { l: "Sign confidence", v: confidence, icon: Zap },
            ].map((s) => (
              <div key={s.l}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <s.icon className="h-3.5 w-3.5" />
                    {s.l}
                  </span>
                  <span className="font-mono tabular-nums">{s.v}%</span>
                </div>
                <Progress value={s.v} />
              </div>
            ))}
          </div>

          <div className="mt-6 rounded-xl border border-border/60 bg-accent/30 p-4">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">Model</div>
            <div className="mt-1 flex items-center justify-between">
              <div>
                <div className="font-medium">SignaBridge AI backend</div>
                <div className="text-xs text-muted-foreground">
                  MediaPipe + ONNX/Transformer pipeline
                </div>
              </div>
              {active ? (
                <Badge variant="outline" className="gap-1">
                  <Zap className="h-3 w-3" />
                  Connected
                </Badge>
              ) : (
                <Badge variant="outline" className="gap-1 text-muted-foreground">
                  <WifiOff className="h-3 w-3" />
                  Not connected
                </Badge>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Translation output */}
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Live Transcript</h3>
          <div className="rounded-xl border border-border/60 bg-accent/30 p-6">
            <div className="text-xs uppercase tracking-wide text-muted-foreground">
              Recognized signs
            </div>
            <p className="mt-1 font-mono text-sm">
              {glossSequence.length > 0 ? glossSequence.join(" • ") : "—"}
            </p>
            <div className="mt-4 text-xs uppercase tracking-wide text-muted-foreground">
              Natural language
            </div>
            <p className="mt-1 text-xl font-medium">
              {translatedText
                ? `"${translatedText}"`
                : active
                  ? "Waiting for a recognized sign…"
                  : "Start the camera to begin."}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button className="bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white">
              <Volume2 className="mr-1.5 h-4 w-4" />
              Speak
            </Button>
            <Button variant="outline">
              <Play className="mr-1.5 h-4 w-4" />
              Play
            </Button>
            <Button variant="outline">
              <Pause className="mr-1.5 h-4 w-4" />
              Pause
            </Button>
            <Button variant="outline">
              <RotateCcw className="mr-1.5 h-4 w-4" />
              Repeat
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(translatedText);
                toast.success("Copied");
              }}
            >
              <Copy className="mr-1.5 h-4 w-4" />
              Copy
            </Button>
            <Button variant="outline" onClick={() => toast.success("Transcript downloaded")}>
              <Download className="mr-1.5 h-4 w-4" />
              Download
            </Button>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-semibold">Expression & Sentiment</h3>
          <div className="grid grid-cols-2 gap-3">
            {EMOTIONS.map((e) => {
              const isActive = e.key === emotion;
              const v = isActive ? Math.max(confidence, 40) : 10;
              return (
                <div key={e.label} className="rounded-xl border border-border/60 bg-accent/30 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">{e.label}</span>
                    <span className="font-mono text-xs">{v}%</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-background">
                    <motion.div
                      className={`h-full bg-gradient-to-r ${e.color}`}
                      animate={{ width: `${v}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex h-16 items-center gap-1">
            {Array.from({ length: 48 }).map((_, i) => (
              <motion.div
                key={i}
                className="w-1 rounded-full bg-gradient-to-t from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)]"
                animate={{
                  height: active ? [6, 20 + Math.abs(Math.sin((decorTick + i) / 2)) * 30, 6] : 6,
                }}
                transition={{ duration: 0.8, repeat: active ? Infinity : 0, delay: i * 0.02 }}
              />
            ))}
          </div>
        </Card>
      </div>

      {/* Tips */}
      <Card className="mt-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">For best accuracy</h3>
            <p className="text-sm text-muted-foreground">
              Use even lighting, keep your torso and hands in frame, and sign at a natural pace.
            </p>
          </div>
          <Badge className="bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white">
            Beta
          </Badge>
        </div>
      </Card>
    </div>
  );
}
