import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useAuth } from "@/context/auth-context";

export const Route = createFileRoute("/auth/register")({ component: Register });

function Register() {
  const nav = useNavigate();
  const { register } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    setIsSubmitting(true);
    try {
      // Every account created here defaults to the "User" role.
      await register(name, email, password);
      toast.success("Account created");
      nav({ to: "/app" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create account");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="glass w-full p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted-foreground">Start giving voice to gestures.</p>
      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div><Label htmlFor="name">Full name</Label><Input id="name" name="name" placeholder="Alex Rivera" className="mt-1.5" required /></div>
        <div><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" placeholder="you@company.com" className="mt-1.5" required /></div>
        <div><Label htmlFor="password">Password</Label><Input id="password" name="password" type="password" placeholder="At least 8 characters" className="mt-1.5" required minLength={8} /></div>
        <Button type="submit" disabled={isSubmitting} className="w-full bg-gradient-to-r from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] text-white">
          {isSubmitting ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">Have an account? <Link to="/auth/login" className="text-primary hover:underline">Sign in</Link></p>
    </Card>
  );
}
