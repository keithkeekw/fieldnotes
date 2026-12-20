import { cn } from "@/lib/utils";

/** Open notebook drawn in the interface ink. */
export function NotebookMark({ className, inverse = false }: { className?: string; inverse?: boolean }) {
  const edge = inverse ? "stroke-white/35" : "stroke-muted-foreground/40";
  const plate = inverse ? "fill-[#14213d] stroke-white" : "fill-background stroke-foreground";
  const rule = inverse ? "stroke-white" : "stroke-foreground";
  const writing = inverse ? "stroke-white/80" : "stroke-ring";
  return (
    <svg viewBox="0 0 88 76" className={cn(inverse ? "text-white" : "text-foreground", className)} fill="none" aria-hidden="true">
      <path
        d="M44 6 6 18.5 10.5 58.5 44 70.5 77.5 58.5 82 18.5Z"
        className={edge}
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <path
        d="M44 10 14 20.5 17.5 54.5 44 64.5 70.5 54.5 74 20.5Z"
        className={plate}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M44 15v46" className={rule} strokeWidth="1.5" />
      <path
        d="M24 30h13M24.6 35.5h11M25.2 41h9"
        className={writing}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path d="M51 29h13M51.6 34.5h11" className={writing} strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M51 46.5c3.4-.6 5-4.6 8.2-6.6 2.4-1.5 4.2-.2 6.6-3.4"
        className={writing}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M51 52c4 2 6.4-1.4 10 1 2.4 1.6 4.4 1 6.8-.6M51 57c3.2-1.4 6.6 1.8 10 .2 2.2-1 4.4-.1 6.4-1.5"
        className={writing}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
