import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { Circle, CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace";

export function ChainOfThought({
  className,
  defaultOpen,
  children,
}: {
  className?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <Trace className={cn("gap-1.5", className)}>
      <TraceCollapsible defaultOpen={defaultOpen}>{children}</TraceCollapsible>
    </Trace>
  );
}

export function ChainOfThoughtHeader({
  children,
  icon: Icon = CircleCheck,
  status,
}: {
  children: ReactNode;
  icon?: LucideIcon;
  status?: "running" | "error" | "pending";
}) {
  return (
    <TraceCollapsibleTrigger>
      <TraceLine status={status}>
        <TraceIcon>
          <Icon className={cn(status === "running" && "animate-spin")} />
        </TraceIcon>
        <TraceTitle>{children}</TraceTitle>
      </TraceLine>
    </TraceCollapsibleTrigger>
  );
}

export function ChainOfThoughtContent({ children }: { children: ReactNode }) {
  return (
    <TraceCollapsibleContent>
      <Trace>{children}</Trace>
    </TraceCollapsibleContent>
  );
}

export function ChainOfThoughtStep({
  label,
  status,
  icon: Icon,
}: {
  label: ReactNode;
  status?: "running" | "error" | "pending";
  icon?: LucideIcon;
}) {
  const IconComponent = Icon ?? (status === "pending" ? Circle : CircleCheck);
  return (
    <TraceLine status={status}>
      <TraceIcon>
        <IconComponent className={cn(status === "running" && "animate-spin")} />
      </TraceIcon>
      <TraceTitle>{label}</TraceTitle>
    </TraceLine>
  );
}
