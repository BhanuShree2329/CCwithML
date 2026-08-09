import { Link } from "@tanstack/react-router";
import { Hand } from "lucide-react";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <Link to="/" className={`flex items-center gap-2 ${className}`}>
      <div className="relative grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-[oklch(0.72_0.17_250)] to-[oklch(0.82_0.14_200)] shadow-[0_0_20px_-4px_oklch(0.78_0.15_220_/_0.6)]">
        <Hand className="h-4 w-4 text-white" strokeWidth={2.5} />
      </div>
      <span className="text-lg font-semibold tracking-tight">SignAI</span>
    </Link>
  );
}
