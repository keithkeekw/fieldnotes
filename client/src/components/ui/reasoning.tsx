import { createContext, useContext, useState, type ReactNode } from "react";
import { CircleCheck, Loader2 } from "lucide-react";
import { Streamdown } from "streamdown";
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

interface ReasoningContextValue {
  isStreaming: boolean;
  duration?: number;
}

const ReasoningContext = createContext<ReasoningContextValue | null>(null);

export function useReasoning(): ReasoningContextValue {
  const context = useContext(ReasoningContext);
  if (!context) {
    throw new Error("useReasoning must be used within a Reasoning component.");
  }
  return context;
}

export function Reasoning({
  isStreaming = false,
  open,
  defaultOpen,
  onOpenChange,
  duration,
  className,
  children,
}: {
  isStreaming?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  duration?: number;
  className?: string;
  children: ReactNode;
}) {
  const [userOpen, setUserOpen] = useState<boolean | null>(defaultOpen ?? null);
  const actualOpen = open ?? userOpen ?? isStreaming;

  const handleOpenChange = (next: boolean) => {
    if (open === undefined) setUserOpen(next);
    onOpenChange?.(next);
  };

  return (
    <ReasoningContext.Provider value={{ isStreaming, duration }}>
      <Trace className={cn("gap-1.5", className)}>
        <TraceCollapsible open={actualOpen} onOpenChange={handleOpenChange}>
          {children}
        </TraceCollapsible>
      </Trace>
    </ReasoningContext.Provider>
  );
}

export function ReasoningTrigger({ className }: { className?: string }) {
  const { isStreaming, duration } = useReasoning();
  const title = isStreaming
    ? "Thinking"
    : duration
      ? `Thought for ${Math.max(1, Math.round(duration))}s`
      : "Thought";

  return (
    <TraceCollapsibleTrigger className={className}>
      <TraceLine status={isStreaming ? "running" : undefined}>
        <TraceIcon>
          {isStreaming ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <CircleCheck aria-hidden />
          )}
        </TraceIcon>
        <TraceTitle>{title}</TraceTitle>
      </TraceLine>
    </TraceCollapsibleTrigger>
  );
}

export function ReasoningContent({
  text,
  children,
  className,
}: {
  text?: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <TraceCollapsibleContent className={className}>
      {text ? (
        <Streamdown
          mode="static"
          parseIncompleteMarkdown={false}
          className="fn-prose whitespace-pre-wrap text-sm leading-relaxed"
        >
          {text}
        </Streamdown>
      ) : (
        children
      )}
    </TraceCollapsibleContent>
  );
}
