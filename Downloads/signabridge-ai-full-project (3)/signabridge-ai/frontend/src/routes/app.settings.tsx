import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";

export const Route = createFileRoute("/app/settings")({ component: SettingsPage });

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-3">
      <div><Label className="text-sm font-medium">{label}</Label>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div>
      <div className="w-full max-w-xs">{children}</div>
    </div>
  );
}

function SettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" description="Personalize your SignAI experience." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="font-semibold">Speech & Language</h3>
          <Separator className="my-4"/>
          <Row label="Language">
            <Select defaultValue="en"><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="en">English (US)</SelectItem><SelectItem value="es">Español</SelectItem><SelectItem value="fr">Français</SelectItem><SelectItem value="de">Deutsch</SelectItem></SelectContent></Select>
          </Row>
          <Row label="Voice">
            <Select defaultValue="ava"><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="ava">Ava — warm</SelectItem><SelectItem value="milo">Milo — bright</SelectItem><SelectItem value="june">June — calm</SelectItem></SelectContent></Select>
          </Row>
          <Row label="Speech speed" hint="1.0× default"><Slider defaultValue={[1]} min={0.5} max={2} step={0.1}/></Row>
          <Row label="Speech volume"><Slider defaultValue={[80]} max={100} step={1}/></Row>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold">Appearance & Camera</h3>
          <Separator className="my-4"/>
          <Row label="Dark mode" hint="Use system when off"><Switch defaultChecked/></Row>
          <Row label="Notifications"><Switch defaultChecked/></Row>
          <Row label="Mirror camera preview"><Switch defaultChecked/></Row>
          <Row label="Offline mode" hint="On-device inference only"><Switch/></Row>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold">Accessibility</h3>
          <Separator className="my-4"/>
          <Row label="Large text mode"><Switch/></Row>
          <Row label="High contrast"><Switch/></Row>
          <Row label="Screen reader support"><Switch defaultChecked/></Row>
          <Row label="Keyboard navigation"><Switch defaultChecked/></Row>
          <Row label="Voice commands"><Switch/></Row>
        </Card>

        <Card className="p-6">
          <h3 className="font-semibold">Privacy & Security</h3>
          <Separator className="my-4"/>
          <Row label="Store history in cloud"><Switch/></Row>
          <Row label="Share anonymous analytics"><Switch defaultChecked/></Row>
          <Row label="Two-factor authentication"><Switch/></Row>
          <Row label="Session timeout" hint="Auto sign-out after inactivity">
            <Select defaultValue="30"><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="15">15 min</SelectItem><SelectItem value="30">30 min</SelectItem><SelectItem value="60">1 hour</SelectItem></SelectContent></Select>
          </Row>
        </Card>
      </div>
    </div>
  );
}
