import { useEffect, type ReactNode, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <Input {...props} className={cn("bg-card", props.className)} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <Textarea {...props} className={cn("bg-card", props.className)} />;
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  dotColor?: string;
}

const EMPTY_SELECT_VALUE = "__empty__";

export function SelectMenu({
  value,
  onValueChange,
  options,
  ariaLabel,
  className,
  disabled,
  placeholder = "Select…",
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
  placeholder?: string;
}) {
  const selected = options.find((option) => option.value === value);
  const hasEmptyOption = options.some((option) => option.value === "");
  const selectValue = value === "" ? (hasEmptyOption ? EMPTY_SELECT_VALUE : undefined) : value;
  const compact = /\bh-8\b/.test(className ?? "");

  return (
    <Select
      value={selectValue}
      onValueChange={(next) => onValueChange(next === EMPTY_SELECT_VALUE ? "" : next)}
      disabled={disabled}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        size={compact ? "sm" : "default"}
        className={cn("w-full bg-card", className)}
      >
        <SelectValue placeholder={placeholder}>
          {selected ? (
            <span className="flex min-w-0 items-center gap-2">
              {selected.dotColor ? (
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ background: selected.dotColor }}
                  aria-hidden
                />
              ) : null}
              <span className="truncate">{selected.label}</span>
            </span>
          ) : undefined}
        </SelectValue>
      </SelectTrigger>
      <SelectContent position="popper" sideOffset={4} className="z-[70]">
        <SelectGroup>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={option.value === "" ? EMPTY_SELECT_VALUE : option.value}
              disabled={option.disabled}
            >
              {option.dotColor ? (
                <span
                  className="size-1.5 shrink-0 rounded-full"
                  style={{ background: option.dotColor }}
                  aria-hidden
                />
              ) : null}
              <span className="truncate">{option.label}</span>
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

export function DateInput({
  value,
  onChange,
  className,
  placeholder = "YYYY-MM-DD",
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <TextInput
      {...props}
      type="text"
      autoComplete="off"
      spellCheck={false}
      placeholder={placeholder}
      maxLength={10}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={cn("mono", className)}
    />
  );
}

export function Field({
  label,
  children,
  hint,
  required,
  group,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  required?: boolean;
  group?: boolean;
}) {
  const content = (
    <>
      <span className="mb-1.5 block text-sm text-muted-foreground">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs text-muted-foreground">{hint}</span> : null}
    </>
  );
  if (group) {
    return (
      <div className="block" role="group" aria-label={label}>
        {content}
      </div>
    );
  }
  return (
    <Label className="block select-text">
      {content}
    </Label>
  );
}

export function DialogFrame({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[min(880px,calc(100dvh-2rem))] w-[calc(100vw-2rem)] overflow-y-auto p-6 sm:max-w-[750px]"
      >
        <DialogHeader className="gap-1.5 pr-8">
          <DialogTitle className="text-lg font-medium tracking-tight">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="text-sm text-muted-foreground">{description}</DialogDescription>
          ) : null}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Menu({ trigger, children }: { trigger: ReactNode; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="z-50 min-w-40">
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function MenuItem({
  children,
  onSelect,
  danger,
}: {
  children: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}) {
  return (
    <DropdownMenuItem
      onSelect={onSelect}
      variant={danger ? "destructive" : "default"}
      className="cursor-pointer"
    >
      {children}
    </DropdownMenuItem>
  );
}

export function PopFrame({ trigger, children, label }: { trigger: ReactNode; children: ReactNode; label: string }) {
  return (
    <Popover>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        aria-label={label}
        className="z-50 w-80 rounded-lg border-border bg-card p-2 shadow-md"
      >
        {children}
      </PopoverContent>
    </Popover>
  );
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title === "FieldNotes" ? title : `${title} · FieldNotes`;
  }, [title]);
}
