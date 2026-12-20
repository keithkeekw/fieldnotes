import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

function Suggestions({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="suggestions"
      className={cn(
        "scrollbar-none flex scroll-fade-x gap-2 overflow-x-auto overscroll-x-contain",
        className,
      )}
      {...props}
    />
  );
}

function Suggestion({ className, children, ...props }: ComponentProps<typeof Button>) {
  return (
    <Button
      data-slot="suggestion"
      variant="outline"
      size="sm"
      className={cn("shrink-0", className)}
      {...props}
    >
      {children}
    </Button>
  );
}

export { Suggestions, Suggestion };
