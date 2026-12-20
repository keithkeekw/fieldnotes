import { AnimatedThemeToggler } from "@/components/ui/animated-theme-toggler";
import { buttonVariants } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={cn("inline-flex", className)}>
          <AnimatedThemeToggler
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative")}
            aria-label="Toggle theme"
          />
        </span>
      </TooltipTrigger>
      <TooltipContent>Toggle Light / Dark Mode</TooltipContent>
    </Tooltip>
  );
}
