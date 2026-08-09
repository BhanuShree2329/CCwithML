import { createFileRoute, Link } from "@tanstack/react-router";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/auth/forgot")({ component: Forgot });

function Forgot() {
  return (
    <Card className="glass w-full p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-1 text-sm text-muted-foreground">We'll email you a reset link.</p>
      <form onSubmit={(e) => { e.preventDefault(); toast.success("Reset link sent"); }} className="mt-6 space-y-4">
        <div><Label>Email</Label><Input type="email" placeholder="you@company.com" className="mt-1.5" /></div>
        <Button type="submit" className="w-full bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white">Send reset link</Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground"><Link to="/auth/login" className="text-primary hover:underline">Back to sign in</Link></p>
    </Card>
  );
}
