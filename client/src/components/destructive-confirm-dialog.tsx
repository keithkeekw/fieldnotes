import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { DialogFrame, Field, TextInput } from "@/components/ui";

export function DestructiveConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  details,
  confirmWord = "Delete",
  confirmLabel = "Delete",
  busyLabel = "Deleting…",
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  details?: ReactNode;
  confirmWord?: string;
  confirmLabel?: string;
  busyLabel?: string;
  onConfirm: () => Promise<boolean> | boolean;
}) {
  return (
    <DialogFrame open={open} onOpenChange={onOpenChange} title={title} description={description}>
      {open ? (
        <ConfirmForm
          details={details}
          confirmWord={confirmWord}
          confirmLabel={confirmLabel}
          busyLabel={busyLabel}
          onConfirm={onConfirm}
          onClose={() => onOpenChange(false)}
        />
      ) : null}
    </DialogFrame>
  );
}

function ConfirmForm({
  details,
  confirmWord,
  confirmLabel,
  busyLabel,
  onConfirm,
  onClose,
}: {
  details?: ReactNode;
  confirmWord: string;
  confirmLabel: string;
  busyLabel: string;
  onConfirm: () => Promise<boolean> | boolean;
  onClose: () => void;
}) {
  const [confirmText, setConfirmText] = useState("");
  const [pending, setPending] = useState(false);
  const canConfirm = confirmText.trim() === confirmWord;

  const submit = async () => {
    if (!canConfirm) {
      toast.error(`Type "${confirmWord}" to confirm.`);
      return;
    }
    setPending(true);
    try {
      const completed = await onConfirm();
      if (completed !== false) onClose();
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      {details ? (
        <div className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-sm">
          {details}
        </div>
      ) : null}
      <Field label={`Type "${confirmWord}" to confirm`} required>
        <TextInput
          value={confirmText}
          onChange={(event) => setConfirmText(event.target.value)}
          placeholder={confirmWord}
          autoComplete="off"
          autoFocus
        />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="destructive"
          className="border-destructive bg-destructive text-destructive-foreground hover:bg-destructive/90"
          disabled={pending || !canConfirm}
        >
          {pending ? busyLabel : confirmLabel}
        </Button>
      </div>
    </form>
  );
}
