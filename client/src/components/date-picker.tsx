import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { cn, isoToDmyDash } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function toIso(year: number, month: number, day: number): string {
  return `${year}-${pad(month + 1)}-${pad(day)}`;
}

function todayParts(): CalendarDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth(), day: now.getDate() };
}

function parseIso(value: string): CalendarDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) return null;
  return { year, month, day };
}

function shiftMonth(year: number, month: number, delta: number): { year: number; month: number } {
  const date = new Date(year, month + delta, 1);
  return { year: date.getFullYear(), month: date.getMonth() };
}

function calendarCells(year: number, month: number): Array<CalendarDate | null> {
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const totalDays = new Date(year, month + 1, 0).getDate();
  const cells: Array<CalendarDate | null> = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= totalDays; day += 1) cells.push({ year, month, day });
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

export function DatePicker({
  value,
  onChange,
  ariaLabel,
  placeholder = "Select date",
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = parseIso(value);
  const today = todayParts();
  const [view, setView] = useState(() => {
    const initial = selected ?? today;
    return { year: initial.year, month: initial.month };
  });

  useEffect(() => {
    if (!open) return;
    const next = parseIso(value) ?? todayParts();
    setView({ year: next.year, month: next.month });
    // Reset the visible month each time the picker opens around the current value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const cells = useMemo(() => calendarCells(view.year, view.month), [view.year, view.month]);
  const todayIso = toIso(today.year, today.month, today.day);

  const choose = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={ariaLabel}
          aria-haspopup="dialog"
          aria-expanded={open}
          className={cn(
            "h-9 w-full justify-between gap-2 px-3 text-left font-normal data-[state=open]:border-ring",
            className,
          )}
        >
          <span className={cn("truncate", value ? "mono text-xs" : "text-muted-foreground")}>
            {value ? isoToDmyDash(value) : placeholder}
          </span>
          <CalendarDays className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={6}
        collisionPadding={12}
        aria-label={`${ariaLabel} calendar`}
        className="z-[60] w-[17.5rem] rounded-lg border-border bg-card p-3 shadow-md"
      >
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Previous month"
            onClick={() => setView((current) => shiftMonth(current.year, current.month, -1))}
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <span className="text-sm font-medium" aria-live="polite">
            {MONTHS[view.month]} {view.year}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label="Next month"
            onClick={() => setView((current) => shiftMonth(current.year, current.month, 1))}
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>

        <div className="mt-3 grid grid-cols-7 gap-1 text-center">
          {WEEKDAYS.map((weekday) => (
            <span key={weekday} className="py-1 text-[10px] font-medium uppercase tracking-[0.08em] text-muted-foreground" aria-hidden>
              {weekday}
            </span>
          ))}
          {cells.map((cell, index) => {
            if (!cell) return <span key={`blank-${index}`} aria-hidden />;
            const iso = toIso(cell.year, cell.month, cell.day);
            const isSelected = value === iso;
            const isToday = todayIso === iso;
            const label = `${cell.day} ${MONTHS[cell.month]} ${cell.year}`;
            return (
              <Button
                key={iso}
                type="button"
                variant={isSelected ? "default" : "ghost"}
                aria-label={label}
                aria-pressed={isSelected}
                onClick={() => choose(iso)}
                className={cn(
                  "mono size-9 rounded-md p-0 text-xs font-normal",
                  !isSelected && "hover:bg-muted",
                  isToday && !isSelected && "border border-foreground/50 font-medium",
                )}
              >
                {cell.day}
              </Button>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs font-normal"
            onClick={() => choose(todayIso)}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 px-2 text-xs font-normal"
            disabled={!value}
            onClick={() => choose("")}
          >
            Clear
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
