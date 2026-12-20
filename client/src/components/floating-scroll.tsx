import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export function FloatingScrollControls() {
  const [scrollState, setScrollState] = useState({ scrollable: false, atTop: true, atBottom: true });

  useEffect(() => {
    const updateScrollState = () => {
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const scrollable = maxScroll > 4;
      setScrollState({
        scrollable,
        atTop: !scrollable || window.scrollY <= 4,
        atBottom: !scrollable || window.scrollY >= maxScroll - 4,
      });
    };
    updateScrollState();
    window.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);
    const observer = new ResizeObserver(updateScrollState);
    observer.observe(document.body);
    return () => {
      window.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
      observer.disconnect();
    };
  }, []);

  const scrollToTop = () => window.scrollTo({ top: 0, behavior: "smooth" });
  const scrollToBottom = () =>
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });

  return createPortal(
    <div className="fixed bottom-6 right-6 z-40 flex flex-col items-center gap-2">
      <div className="inline-flex flex-col overflow-hidden rounded-full border border-border bg-card shadow-lg">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-none"
              aria-label="Scroll to top"
              disabled={!scrollState.scrollable || scrollState.atTop}
              onClick={scrollToTop}
            >
              <ChevronUp className="size-4" aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">Scroll to top</TooltipContent>
        </Tooltip>
        <div className="mx-auto h-px w-5 bg-border" aria-hidden />
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="rounded-none"
              aria-label="Scroll to bottom"
              disabled={!scrollState.scrollable || scrollState.atBottom}
              onClick={scrollToBottom}
            >
              <ChevronDown className="size-4" aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="left">Scroll to bottom</TooltipContent>
        </Tooltip>
      </div>
    </div>,
    document.body,
  );
}
