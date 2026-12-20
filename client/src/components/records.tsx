import {
  ENTRY_SENTIMENTS,
  FOLLOW_UP_STATUSES,
  MAX_UPLOAD_BYTES,
  formatBytes,
  formatDMY,
  isOverdue,
  localISODate,
  type AttachmentRecord,
  type EntryRecord,
  type EntrySentiment,
  type EntryTypeRecord,
  type FollowUpRecord,
  type FollowUpStatus,
  type LinkInput,
  type TimelineNoteRecord,
} from "@fieldnotes/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, ChevronsDownUp, ChevronsUpDown, Eye, FileText, LayoutList, Link2, ListPlus, Paperclip, Pencil, Rows3, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiError, api } from "@/lib/api";
import { cn, isValidIsoDate } from "@/lib/utils";
import { usePersistentState } from "@/lib/use-persistent-state";
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
  AttachmentTrigger,
} from "@/components/ui/attachment";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RichTextEditor } from "@/components/editor";
import { DatePicker } from "@/components/date-picker";
import { DestructiveConfirmDialog } from "@/components/destructive-confirm-dialog";
import { PaginationBar } from "@/components/pagination-bar";
import { DateInput, DialogFrame, Field, SelectMenu, TextInput } from "@/components/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

const STATUS_DOT: Record<FollowUpStatus, string> = {
  Backlog: "#71717a",
  Pending: "#64748b",
  "On-Going": "#0f766e",
  Solved: "#6b7f6e",
};

const SENTIMENT_DOT: Record<EntrySentiment, string> = {
  Positive: "#15803d",
  Neutral: "#18181b",
  Negative: "#b91c1c",
};

function cleanLinks(links: LinkInput[]): LinkInput[] {
  return links
    .map((link) => ({ label: link.label?.trim() || null, url: link.url.trim() }))
    .filter((link) => link.url);
}

async function uploadAll(parentType: "entry" | "follow_up", parentId: string, files: File[]) {
  for (const file of files) {
    if (file.size > MAX_UPLOAD_BYTES) throw new ApiError(`${file.name} exceeds the 10 MB limit.`, 413);
    await api.upload(parentType, parentId, file);
  }
}

export function LinkFields({ links, onChange }: { links: LinkInput[]; onChange: (links: LinkInput[]) => void }) {
  return (
    <div className="space-y-2">
      {links.map((link, index) => (
        <div key={index} className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)_auto]">
          <TextInput
            value={link.label ?? ""}
            placeholder="Label"
            aria-label="Link label"
            onChange={(event) => onChange(links.map((item, i) => (i === index ? { ...item, label: event.target.value } : item)))}
          />
          <TextInput
            value={link.url}
            placeholder="https://"
            aria-label="Link URL"
            onChange={(event) => onChange(links.map((item, i) => (i === index ? { ...item, url: event.target.value } : item)))}
          />
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange(links.filter((_, i) => i !== index))}>
            Remove
          </Button>
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" onClick={() => onChange([...links, { label: "", url: "" }])}>
        Add link
      </Button>
    </div>
  );
}

function attachmentMeta(name: string, sizeBytes: number): string {
  const dot = name.lastIndexOf(".");
  const extension = dot > 0 && dot < name.length - 1 ? name.slice(dot + 1).toUpperCase() : "FILE";
  return `${extension} · ${formatBytes(sizeBytes)}`;
}

function FilePicker({ files, onChange }: { files: File[]; onChange: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div>
      <Input
        ref={inputRef}
        type="file"
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          const input = event.currentTarget;
          const next = Array.from(input.files ?? []);
          const tooBig = next.find((file) => file.size > MAX_UPLOAD_BYTES);
          input.value = "";
          if (tooBig) {
            toast.error(`${tooBig.name} exceeds the 10 MB limit.`);
            return;
          }
          const merged = [...files];
          for (const file of next) {
            if (!merged.some((existing) => existing.name === file.name && existing.size === file.size)) {
              merged.push(file);
            }
          }
          onChange(merged);
        }}
      />
      <Button type="button" variant="outline" onClick={() => inputRef.current?.click()}>
        <Paperclip className="size-4" aria-hidden />
        Choose files
      </Button>
      {files.length > 0 ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {files.map((file, index) => (
            <Attachment key={`${file.name}-${file.size}-${index}`} size="sm" state="idle">
              <AttachmentMedia>
                <FileText aria-hidden />
              </AttachmentMedia>
              <AttachmentContent>
                <AttachmentTitle>{file.name}</AttachmentTitle>
                <AttachmentDescription>{attachmentMeta(file.name, file.size)}</AttachmentDescription>
              </AttachmentContent>
              <AttachmentActions>
                <AttachmentAction
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  onClick={() => onChange(files.filter((_, i) => i !== index))}
                >
                  <X aria-hidden />
                </AttachmentAction>
              </AttachmentActions>
            </Attachment>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function EntryDialog({
  open,
  onOpenChange,
  employeeId,
  types,
  entry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  types: EntryTypeRecord[];
  entry?: EntryRecord | null;
}) {
  return (
    <DialogFrame
      open={open}
      onOpenChange={onOpenChange}
      title={entry ? "Edit Entry" : "Add Entry"}
      description="Notes are saved with the date and type you choose."
    >
      {open ? (
        <EntryForm
          employeeId={employeeId}
          types={types}
          entry={entry}
          onDone={() => onOpenChange(false)}
        />
      ) : null}
    </DialogFrame>
  );
}

function EntryForm({
  employeeId,
  types,
  entry,
  onDone,
}: {
  employeeId: string;
  types: EntryTypeRecord[];
  entry?: EntryRecord | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const activeTypes = types.filter((type) => type.isActive || type.id === entry?.entryTypeId);
  const [entryTypeId, setEntryTypeId] = useState(entry?.entryTypeId ?? activeTypes[0]?.id ?? "");
  const [entryDate, setEntryDate] = useState(entry?.entryDate ?? localISODate());
  const [title, setTitle] = useState(entry?.title ?? "");
  const [sentiment, setSentiment] = useState<EntrySentiment | "">(entry?.sentiment ?? "");
  const [html, setHtml] = useState(entry?.contentHtml ?? "<p></p>");
  const [links, setLinks] = useState<LinkInput[]>(entry?.links.map((link) => ({ label: link.label, url: link.url })) ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [timelineDate, setTimelineDate] = useState(localISODate());
  const [timelineNote, setTimelineNote] = useState("");
  const [deletingNote, setDeletingNote] = useState<TimelineNoteRecord | null>(null);
  const [pending, setPending] = useState(false);
  const kept = (entry?.attachments ?? []).filter((file) => !removed.includes(file.id));
  const timeline = useQuery({ queryKey: ["timeline", employeeId], queryFn: () => api.timeline(employeeId) });
  const timelineNotes = timeline.data ?? [];

  const removeTimelineNote = async (item: TimelineNoteRecord): Promise<boolean> => {
    try {
      await api.deleteTimelineNote(item.id);
      await queryClient.invalidateQueries({ queryKey: ["timeline", employeeId] });
      toast.success("Timeline note deleted.");
      return true;
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The timeline note could not be deleted.");
      return false;
    }
  };

  const save = async () => {
    if (!title.trim()) {
      toast.error("Add a title.");
      return;
    }
    if (!entryTypeId) {
      toast.error("Choose an entry type.");
      return;
    }
    if (!isValidIsoDate(entryDate)) {
      toast.error("Choose a valid entry date.");
      return;
    }
    if (!sentiment) {
      toast.error("Choose a sentiment.");
      return;
    }
    const trimmedTimelineNote = timelineNote.trim();
    if (trimmedTimelineNote && !isValidIsoDate(timelineDate)) {
      toast.error("Choose a valid timeline date.");
      return;
    }
    setPending(true);
    try {
      const body = { entryTypeId, entryDate, title: title.trim(), sentiment, contentHtml: html, links: cleanLinks(links) };
      const saved = entry ? await api.updateEntry(entry.id, body) : await api.createEntry(employeeId, body);
      for (const id of removed) await api.deleteAttachment(id);
      await uploadAll("entry", saved.id, files);
      if (trimmedTimelineNote) {
        await api.createTimelineNote(employeeId, { noteDate: timelineDate, note: trimmedTimelineNote });
        await queryClient.invalidateQueries({ queryKey: ["timeline", employeeId] });
      }
      await queryClient.invalidateQueries({ queryKey: ["entries", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["employee", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success(entry ? "Entry updated." : "Entry added.");
      onDone();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The entry could not be saved.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Field label="Title" required>
        <TextInput
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={300}
          placeholder="Entry title"
          required
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date" required>
          <DateInput aria-label="Entry date" value={entryDate} onChange={setEntryDate} required />
        </Field>
        <div>
          <Label className="mb-1.5 block text-sm font-normal text-muted-foreground">
            Entry type<span className="text-destructive"> *</span>
          </Label>
          <SelectMenu
            ariaLabel="Entry type"
            value={entryTypeId}
            onValueChange={setEntryTypeId}
            placeholder="Select entry type"
            options={activeTypes.map((type) => ({
              value: type.id,
              label: `${type.name}${type.isActive ? "" : " (inactive)"}`,
            }))}
          />
        </div>
        <div>
          <Label className="mb-1.5 block text-sm font-normal text-muted-foreground">
            Sentiment<span className="text-destructive"> *</span>
          </Label>
          <SelectMenu
            ariaLabel="Sentiment"
            value={sentiment}
            onValueChange={(value) => setSentiment(value as EntrySentiment)}
            placeholder="Select sentiment"
            options={ENTRY_SENTIMENTS.map((item) => ({ value: item, label: item, dotColor: SENTIMENT_DOT[item] }))}
          />
        </div>
      </div>
      <Field label="Note" group>
        <RichTextEditor value={html} onChange={setHtml} />
      </Field>
      <section className="space-y-3 rounded-lg border border-border bg-muted/30 p-3.5">
        <div>
          <h3 className="text-sm font-medium">Timeline note</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Optional. Add a dated short note that appears in the employee’s timeline.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
          <Field label="Timeline date">
            <DateInput aria-label="Timeline date" value={timelineDate} onChange={setTimelineDate} />
          </Field>
          <Field label="Short note">
            <TextInput
              value={timelineNote}
              onChange={(event) => setTimelineNote(event.target.value)}
              maxLength={500}
              placeholder="Add a short timeline note…"
            />
          </Field>
        </div>
        {timeline.isLoading ? (
          <div className="space-y-3 border-t border-border pt-3" role="status" aria-label="Loading timeline…">
            <div className="h-3.5 w-28 animate-pulse rounded bg-muted" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            <span className="sr-only">Loading timeline…</span>
          </div>
        ) : timelineNotes.length > 0 ? (
          <div className="border-t border-border pt-3">
            <p className="text-xs font-medium text-muted-foreground">Timeline</p>
            <ol className="relative mt-3 ml-1.5 max-h-52 space-y-4 overflow-y-auto border-l border-border pl-5 pr-1">
              {timelineNotes.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    className="absolute -left-[1.5625rem] top-1.5 size-2.5 rounded-full border-2 border-background bg-foreground"
                    aria-hidden
                  />
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <time dateTime={item.noteDate} className="mono text-xs font-semibold text-muted-foreground">
                        {formatDMY(item.noteDate)}
                      </time>
                      <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{item.note}</p>
                    </div>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete timeline note from ${formatDMY(item.noteDate)}`}
                          onClick={() => setDeletingNote(item)}
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Delete note</TooltipContent>
                    </Tooltip>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <p className="border-t border-border pt-3 text-xs text-muted-foreground">
            No timeline notes yet. Add a date and short note above to start the timeline.
          </p>
        )}
        <DestructiveConfirmDialog
          open={Boolean(deletingNote)}
          onOpenChange={(open) => !open && setDeletingNote(null)}
          title="Delete Timeline Note"
          description="This permanently deletes the timeline note. This action cannot be undone."
          confirmLabel="Delete note"
          busyLabel="Deleting…"
          details={
            deletingNote ? (
              <>
                <p className="mono font-medium">{formatDMY(deletingNote.noteDate)}</p>
                <p className="mt-0.5 text-muted-foreground">{deletingNote.note}</p>
              </>
            ) : null
          }
          onConfirm={() => (deletingNote ? removeTimelineNote(deletingNote) : false)}
        />
      </section>
      <Field label="Links" group>
        <LinkFields links={links} onChange={setLinks} />
      </Field>
      {kept.length > 0 ? (
        <Field label="Current files" group>
          <div className="flex flex-wrap gap-2">
            {kept.map((file) => (
              <SavedAttachment
                key={file.id}
                file={file}
                onRemove={() => setRemoved((current) => [...current, file.id])}
              />
            ))}
          </div>
        </Field>
      ) : null}
      <Field label="Add files" hint="Any file type. 10 MB each." group>
        <FilePicker files={files} onChange={setFiles} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save entry"}
        </Button>
      </div>
    </form>
  );
}

export function FollowUpDialog({
  open,
  onOpenChange,
  entryId,
  employeeId,
  followUp,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entryId: string;
  employeeId: string;
  followUp?: FollowUpRecord | null;
}) {
  return (
    <DialogFrame open={open} onOpenChange={onOpenChange} title={followUp ? "Edit Follow-Up" : "Add Follow-Up"}>
      {open ? (
        <FollowUpForm entryId={entryId} employeeId={employeeId} followUp={followUp} onDone={() => onOpenChange(false)} />
      ) : null}
    </DialogFrame>
  );
}

export interface FollowUpViewContext {
  employeeName?: string;
  entryTitle?: string;
  entryDate?: string;
  entryTypeName?: string;
  entryTypeColor?: string;
}

type FollowUpViewData = Pick<FollowUpRecord, "title" | "status" | "dueDate" | "notes" | "links" | "attachments">;

export function FollowUpViewDialog({
  followUp,
  context,
  onClose,
  onEdit,
}: {
  followUp: FollowUpViewData | null;
  context?: FollowUpViewContext;
  onClose: () => void;
  onEdit?: () => void;
}) {
  const plainNotes = followUp ? followUp.notes.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim() : "";
  const overdue = Boolean(followUp && followUp.status !== "Solved" && isOverdue(followUp.dueDate));

  return (
    <DialogFrame
      open={Boolean(followUp)}
      onOpenChange={(open) => !open && onClose()}
      title={followUp?.title || "Follow-Up"}
      description={
        followUp ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-muted/50 px-2 py-0.5 text-xs text-foreground">
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ background: STATUS_DOT[followUp.status] }}
                aria-hidden
              />
              {followUp.status}
            </span>
            <span>{followUp.dueDate ? `Due ${followUp.dueDate}` : "No due date"}</span>
            {overdue ? (
              <>
                <span aria-hidden>·</span>
                <span className="text-destructive">Overdue</span>
              </>
            ) : null}
          </span>
        ) : undefined
      }
    >
      {followUp ? (
        <div className="space-y-5">
          {context && (context.employeeName || context.entryTitle || context.entryDate || context.entryTypeName) ? (
            <section>
              <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Details</h3>
              <dl className="mt-2 grid gap-3 rounded-lg border border-border bg-background/60 px-4 py-3 text-sm sm:grid-cols-2">
                {context.employeeName ? (
                  <div>
                    <dt className="text-xs text-muted-foreground">Employee</dt>
                    <dd className="mt-0.5">{context.employeeName}</dd>
                  </div>
                ) : null}
                {context.entryTitle || context.entryDate || context.entryTypeName ? (
                  <div>
                    <dt className="text-xs text-muted-foreground">Entry</dt>
                    <dd className="mt-0.5">
                      {context.entryTitle ? <p className="font-medium">{context.entryTitle}</p> : null}
                      <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {context.entryDate ? <span className="mono">{context.entryDate}</span> : null}
                        {context.entryDate && context.entryTypeName ? <span aria-hidden>·</span> : null}
                        {context.entryTypeName ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="size-1.5 shrink-0 rounded-full"
                              style={{ background: context.entryTypeColor ?? "#64748b" }}
                              aria-hidden
                            />
                            {context.entryTypeName}
                          </span>
                        ) : null}
                      </p>
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>
          ) : null}

          <section>
            <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Notes</h3>
            {plainNotes ? (
              <div
                className="fn-prose mt-2 rounded-lg border border-border bg-background/60 px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere]"
                dangerouslySetInnerHTML={{ __html: followUp.notes }}
              />
            ) : (
              <p className="mt-2 rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No notes were added for this follow-up.
              </p>
            )}
          </section>

          {followUp.links.length > 0 ? (
            <section>
              <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Links</h3>
              <LinkChips links={followUp.links} />
            </section>
          ) : null}

          {followUp.attachments.length > 0 ? (
            <section>
              <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Attachments</h3>
              <AttachmentPills files={followUp.attachments} />
            </section>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            {onEdit ? (
              <Button type="button" onClick={onEdit}>
                Edit follow-up
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </DialogFrame>
  );
}

function FollowUpForm({
  entryId,
  employeeId,
  followUp,
  onDone,
}: {
  entryId: string;
  employeeId: string;
  followUp?: FollowUpRecord | null;
  onDone: () => void;
}) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(followUp?.title ?? "");
  const [status, setStatus] = useState<FollowUpStatus>(followUp?.status ?? "Backlog");
  const [dueDate, setDueDate] = useState(followUp?.dueDate ?? "");
  const [notes, setNotes] = useState(followUp?.notes ?? "");
  const [links, setLinks] = useState<LinkInput[]>(followUp?.links.map((link) => ({ label: link.label, url: link.url })) ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const kept = (followUp?.attachments ?? []).filter((file) => !removed.includes(file.id));

  const save = async () => {
    if (!title.trim()) {
      toast.error("Add a title.");
      return;
    }
    if (dueDate && !isValidIsoDate(dueDate)) {
      toast.error("Use YYYY-MM-DD for the due date.");
      return;
    }
    setPending(true);
    try {
      const body = { title: title.trim(), status, dueDate: dueDate || null, notes, links: cleanLinks(links) };
      const saved = followUp ? await api.updateFollowUp(followUp.id, body) : await api.createFollowUp(entryId, body);
      for (const id of removed) await api.deleteAttachment(id);
      await uploadAll("follow_up", saved.id, files);
      await queryClient.invalidateQueries({ queryKey: ["entries", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["reminders"] });
      await queryClient.invalidateQueries({ queryKey: ["employee", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success(followUp ? "Follow-up updated." : "Follow-up added.");
      onDone();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The follow-up could not be saved.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Field label="Title" required>
        <TextInput value={title} onChange={(event) => setTitle(event.target.value)} maxLength={300} required />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label className="mb-1.5 block text-sm font-normal text-muted-foreground">Status</Label>
          <SelectMenu
            ariaLabel="Follow-up status"
            value={status}
            onValueChange={(value) => setStatus(value as FollowUpStatus)}
            options={FOLLOW_UP_STATUSES.map((item) => ({ value: item, label: item }))}
          />
        </div>
        <Field label="Due date" group>
          <DatePicker ariaLabel="Due date" value={dueDate} onChange={setDueDate} placeholder="Select due date" />
        </Field>
      </div>
      <Field label="Notes" group>
        <RichTextEditor
          value={notes}
          onChange={setNotes}
          placeholder="Add context, next steps, or details for this follow-up…"
        />
      </Field>
      <Field label="Links" group>
        <LinkFields links={links} onChange={setLinks} />
      </Field>
      {kept.length > 0 ? (
        <Field label="Current files" group>
          <div className="flex flex-wrap gap-2">
            {kept.map((file) => (
              <SavedAttachment
                key={file.id}
                file={file}
                onRemove={() => setRemoved((current) => [...current, file.id])}
              />
            ))}
          </div>
        </Field>
      ) : null}
      <Field label="Add files" hint="Any file type. 10 MB each." group>
        <FilePicker files={files} onChange={setFiles} />
      </Field>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button disabled={pending}>
          {pending ? "Saving…" : "Save follow-up"}
        </Button>
      </div>
    </form>
  );
}

export function StatusToggle({
  followUp,
  employeeId,
  entry,
}: {
  followUp: FollowUpRecord;
  employeeId: string;
  entry: EntryRecord;
}) {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  const change = async (status: FollowUpStatus) => {
    if (status === followUp.status || pending) return;
    setPending(true);
    queryClient.setQueriesData<EntryRecord[]>({ queryKey: ["entries", employeeId] }, (current) =>
      current?.map((item) =>
        item.id === entry.id
          ? { ...item, followUps: item.followUps.map((row) => (row.id === followUp.id ? { ...row, status } : row)) }
          : item,
      ),
    );
    try {
      await api.updateFollowUp(followUp.id, { status });
      await queryClient.invalidateQueries({ queryKey: ["reminders"] });
      await queryClient.invalidateQueries({ queryKey: ["employee", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      await queryClient.invalidateQueries({ queryKey: ["entries", employeeId] });
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Status could not be updated.");
      await queryClient.invalidateQueries({ queryKey: ["entries", employeeId] });
    } finally {
      setPending(false);
    }
  };

  return (
    <div
      className="inline-flex shrink-0 items-center rounded-full border border-border bg-card p-0.5"
      role="group"
      aria-label="Follow-up status"
    >
      {FOLLOW_UP_STATUSES.map((status) => {
        const selected = followUp.status === status;
        return (
          <Button
            key={status}
            type="button"
            variant={selected ? "default" : "ghost"}
            size="sm"
            aria-pressed={selected}
            disabled={pending}
            onClick={() => void change(status)}
            className={cn(
              "h-7 min-h-7 gap-1.5 rounded-full border-transparent px-2.5 text-xs font-normal disabled:opacity-50",
              selected
                ? "bg-foreground text-background hover:opacity-90"
                : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <span
              className="size-1.5 rounded-full"
              style={{ background: selected ? "currentColor" : STATUS_DOT[status] }}
            />
            {status}
          </Button>
        );
      })}
    </div>
  );
}

function SavedAttachment({
  file,
  onRemove,
  asLink = false,
}: {
  file: AttachmentRecord;
  onRemove?: () => void;
  asLink?: boolean;
}) {
  return (
    <Attachment size="sm">
      <AttachmentMedia>
        <FileText aria-hidden />
      </AttachmentMedia>
      <AttachmentContent>
        <AttachmentTitle>{file.originalName}</AttachmentTitle>
        <AttachmentDescription>{attachmentMeta(file.originalName, file.sizeBytes)}</AttachmentDescription>
      </AttachmentContent>
      {onRemove ? (
        <AttachmentActions>
          <AttachmentAction type="button" aria-label={`Remove ${file.originalName}`} onClick={onRemove}>
            <X aria-hidden />
          </AttachmentAction>
        </AttachmentActions>
      ) : null}
      {asLink ? (
        <AttachmentTrigger asChild>
          <a href={`/api/attachments/${file.id}/file`} aria-label={`Open ${file.originalName}`} />
        </AttachmentTrigger>
      ) : null}
    </Attachment>
  );
}

function AttachmentPills({ files }: { files: AttachmentRecord[] }) {
  if (files.length === 0) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {files.map((file) => (
        <SavedAttachment key={file.id} file={file} asLink />
      ))}
    </div>
  );
}

function AttachmentIndicator({ files }: { files: AttachmentRecord[] }) {
  if (files.length === 0) return null;
  const label = `${files.length} ${files.length === 1 ? "attachment" : "attachments"}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          tabIndex={0}
          aria-label={label}
          className="inline-flex shrink-0 items-center rounded-sm text-muted-foreground"
        >
          <Paperclip className="size-3.5" aria-hidden />
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function LinkIndicator({ links }: { links: Array<{ label: string | null; url: string }> }) {
  if (links.length === 0) return null;
  const label = `${links.length} ${links.length === 1 ? "link" : "links"}`;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          tabIndex={0}
          aria-label={label}
          className="inline-flex shrink-0 items-center rounded-sm text-muted-foreground"
        >
          <Link2 className="size-3.5" aria-hidden />
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function LinkChips({
  links,
  compact = false,
}: {
  links: Array<{ id: string; label: string | null; url: string }>;
  compact?: boolean;
}) {
  if (links.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap gap-1.5", compact ? "mt-2" : "mt-3")}>
      {links.map((link) => (
        <a
          key={link.id}
          href={link.url}
          target="_blank"
          rel="noreferrer"
          className={cn(
            "max-w-64 truncate rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            compact ? "px-1.5 py-0.5 text-[11px]" : "px-2 py-1 text-xs",
          )}
        >
          {link.label?.trim() || link.url}
        </a>
      ))}
    </div>
  );
}

export const ENTRY_LIMITS = ["25", "50", "100"] as const;

export function EntryFeed({
  employeeId,
  entries,
  types,
  totalEntries,
  page,
  pageSize,
  onPageChange,
  onPageSizeChange,
  filtersActive = false,
  openFollowUpId,
}: {
  employeeId: string;
  entries: EntryRecord[];
  types: EntryTypeRecord[];
  totalEntries: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  filtersActive?: boolean;
  openFollowUpId?: string | null;
}) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [entryLayout, setEntryLayout] = usePersistentState<"comfort" | "compact">(
    "fieldnotes:entry-layout",
    "comfort",
    (value): value is "comfort" | "compact" => value === "comfort" || value === "compact",
  );
  const [followUpExpansion, setFollowUpExpansion] = useState<Record<string, boolean>>({});
  const [viewEntry, setViewEntry] = useState<EntryRecord | null>(null);
  const [editEntry, setEditEntry] = useState<EntryRecord | null>(null);
  const [deleteEntry, setDeleteEntry] = useState<EntryRecord | null>(null);
  const [deleteFollowUp, setDeleteFollowUp] = useState<FollowUpRecord | null>(null);
  const [followEntry, setFollowEntry] = useState<string | null>(null);
  const [viewFollow, setViewFollow] = useState<{ entry: EntryRecord; followUp: FollowUpRecord } | null>(null);
  const [editFollow, setEditFollow] = useState<{ entryId: string; followUp: FollowUpRecord } | null>(null);

  const removeEntry = async (entry: EntryRecord): Promise<boolean> => {
    try {
      await api.deleteEntry(entry.id);
      await queryClient.invalidateQueries({ queryKey: ["entries", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["employee", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["reminders"] });
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success("Entry deleted.");
      return true;
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The entry could not be deleted.");
      return false;
    }
  };

  const removeFollowUp = async (followUp: FollowUpRecord): Promise<boolean> => {
    try {
      await api.deleteFollowUp(followUp.id);
      await queryClient.invalidateQueries({ queryKey: ["entries", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["reminders"] });
      await queryClient.invalidateQueries({ queryKey: ["employee", employeeId] });
      await queryClient.invalidateQueries({ queryKey: ["employees"] });
      toast.success("Follow-up deleted.");
      return true;
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The follow-up could not be deleted.");
      return false;
    }
  };

  const openFollowUps = entries.reduce(
    (total, entry) => total + entry.followUps.filter((followUp) => followUp.status !== "Solved").length,
    0,
  );

  useEffect(() => {
    setFollowUpExpansion({});
  }, [entryLayout]);

  useEffect(() => {
    if (!openFollowUpId) return;
    const entry = entries.find((item) => item.followUps.some((followUp) => followUp.id === openFollowUpId));
    const followUp = entry?.followUps.find((item) => item.id === openFollowUpId);
    if (entry && followUp) setViewFollow({ entry, followUp });
  }, [entries, openFollowUpId]);

  const clearFollowUpParam = () => {
    if (!searchParams.has("followUp")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("followUp");
    setSearchParams(next, { replace: true });
  };


  const entriesWithFollowUps = entries.filter((entry) => entry.followUps.length > 0);
  const allFollowUpsExpanded =
    entriesWithFollowUps.length > 0 &&
    entriesWithFollowUps.every((entry) => followUpExpansion[entry.id] ?? false);
  const toggleAllFollowUps = () => {
    const next = !allFollowUpsExpanded;
    setFollowUpExpansion(
      Object.fromEntries(entriesWithFollowUps.map((entry) => [entry.id, next])),
    );
  };

  return (
    <div>
      {totalEntries === 0 ? (
        <div className="mt-4 rounded-lg border border-dashed border-border px-6 py-14 text-center">
          <p className="text-sm text-muted-foreground">
            {filtersActive ? "No entries match these filters." : "No notes yet."}
          </p>
          {!filtersActive ? (
            <p className="mt-1 text-xs text-muted-foreground/80">Add the first entry to start this record.</p>
          ) : null}
        </div>
      ) : (
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
            <div className="flex items-baseline gap-3">
              <p className="mono text-[11px] tracking-[0.06em] text-muted-foreground">
                {totalEntries} {totalEntries === 1 ? "Entry" : "Entries"}
              </p>
              {openFollowUps > 0 ? (
                <p className="mono text-[11px] text-muted-foreground">
                  {openFollowUps} open {openFollowUps === 1 ? "follow-up" : "follow-ups"}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex rounded-md border border-border bg-card p-0.5"
                role="group"
                aria-label="Entry display"
              >
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={entryLayout === "comfort" ? "default" : "ghost"}
                      size="sm"
                      aria-label="Comfort"
                      aria-pressed={entryLayout === "comfort"}
                      className={cn(
                        "h-7 w-7 rounded-sm border-transparent px-0",
                        entryLayout !== "comfort" && "text-muted-foreground hover:bg-transparent hover:text-foreground",
                      )}
                      onClick={() => setEntryLayout("comfort")}
                    >
                      <LayoutList className="size-3.5" aria-hidden />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Comfort</TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant={entryLayout === "compact" ? "default" : "ghost"}
                      size="sm"
                      aria-label="Compact"
                      aria-pressed={entryLayout === "compact"}
                      className={cn(
                        "h-7 w-7 rounded-sm border-transparent px-0",
                        entryLayout !== "compact" && "text-muted-foreground hover:bg-transparent hover:text-foreground",
                      )}
                      onClick={() => setEntryLayout("compact")}
                    >
                      <Rows3 className="size-3.5" aria-hidden />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Compact</TooltipContent>
                </Tooltip>
              </div>
            </div>
          </div>
          <ul>
            {entries.map((entry) => {
              const compact = entryLayout === "compact";
              const meta = (
                <>
                  <time
                    dateTime={entry.entryDate}
                    className={cn("mono font-semibold text-muted-foreground", compact ? "text-[11px]" : "text-xs")}
                  >
                    {entry.entryDate}
                  </time>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-card text-muted-foreground",
                      compact ? "px-2 py-0 text-[11px]" : "px-2.5 py-0.5 text-xs",
                    )}
                  >
                    <span
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ background: entry.entryTypeColor }}
                    />
                    {entry.entryTypeName}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-muted/50 text-muted-foreground",
                      compact ? "px-2 py-0 text-[11px]" : "px-2.5 py-0.5 text-xs",
                    )}
                  >
                    <span
                      className="size-1.5 shrink-0 rounded-full"
                      style={{ background: SENTIMENT_DOT[entry.sentiment] }}
                      aria-hidden
                    />
                    {entry.sentiment}
                  </span>
                </>
              );
              const title = (
                <div
                  className={cn(
                    "flex min-w-0 items-center gap-1.5",
                    compact && "flex-1",
                  )}
                >
                  {entry.title ? (
                    <h3
                      className={cn(
                        "max-w-[72ch] break-words font-medium leading-snug tracking-tight",
                        compact ? "text-sm" : "text-base",
                      )}
                    >
                      {entry.title}
                    </h3>
                  ) : null}
                  <AttachmentIndicator files={entry.attachments} />
                  <LinkIndicator links={entry.links} />
                </div>
              );
              const actions = (
                <div className="flex shrink-0 items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="View entry"
                        onClick={() => setViewEntry(entry)}
                      >
                        <Eye className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>View entry</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Edit entry"
                        onClick={() => setEditEntry(entry)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Edit entry</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-sm"
                        aria-label="Delete entry"
                        onClick={() => setDeleteEntry(entry)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Delete entry</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="outline"
                        size="icon-sm"
                        className="relative"
                        aria-label={entry.followUps.length > 0 ? `Follow-ups, ${entry.followUps.length}` : "Add follow-up"}
                        onClick={() => setFollowEntry(entry.id)}
                      >
                        <ListPlus className="size-4" />
                        {entry.followUps.length > 0 ? (
                          <span className="mono absolute -right-1 -top-1 grid min-w-4 place-items-center rounded-full bg-destructive px-1 text-[10px] text-white">
                            {entry.followUps.length > 9 ? "9+" : entry.followUps.length}
                          </span>
                        ) : null}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Add follow-up</TooltipContent>
                  </Tooltip>
                </div>
              );
              const details = (
                <>
                  {entry.followUps.length > 0 ? (
                    <FollowUpPanel
                      followUps={entry.followUps}
                      entry={entry}
                      employeeId={employeeId}
                      compact={compact}
                      expanded={followUpExpansion[entry.id] ?? false}
                      onExpandedChange={(expanded) =>
                        setFollowUpExpansion((current) => ({ ...current, [entry.id]: expanded }))
                      }
                      onView={(followUp) => setViewFollow({ entry, followUp })}
                      onEdit={(followUp) => setEditFollow({ entryId: entry.id, followUp })}
                      onDelete={(followUp) => setDeleteFollowUp(followUp)}
                    />
                  ) : null}
                </>
              );

              return (
                <li
                  key={entry.id}
                  id={`entry-${entry.id}`}
                  className={cn("entry-anchor group border-b border-border", compact ? "py-3" : "py-5")}
                >
                  {compact ? (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
                        {meta}
                        {title}
                        {actions}
                      </div>
                      <div className="min-w-0">{details}</div>
                    </div>
                  ) : (
                    <div className="grid gap-x-6 gap-y-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
                      <div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
                        {meta}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-start justify-between gap-4">
                          {title}
                          {actions}
                        </div>
                        {details}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <PaginationBar
            totalItems={totalEntries}
            page={page}
            pageSize={pageSize}
            onPageChange={onPageChange}
            onPageSizeChange={onPageSizeChange}
          />
        </div>
      )}
      {entriesWithFollowUps.length > 0
        ? createPortal(
            <div className="fixed bottom-[6.75rem] right-6 z-40">
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    type="button"
                    size="icon"
                    className="rounded-full shadow-lg"
                    aria-label={allFollowUpsExpanded ? "Collapse all follow-ups" : "Expand all follow-ups"}
                    onClick={toggleAllFollowUps}
                  >
                    {allFollowUpsExpanded ? (
                      <ChevronsDownUp className="size-4" aria-hidden />
                    ) : (
                      <ChevronsUpDown className="size-4" aria-hidden />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="left">
                  {allFollowUpsExpanded ? "Collapse all follow-ups" : "Expand all follow-ups"}
                </TooltipContent>
              </Tooltip>
            </div>,
            document.body,
          )
        : null}
      <EntryViewDialog
        entry={viewEntry}
        employeeId={employeeId}
        onClose={() => setViewEntry(null)}
        onEdit={() => {
          setEditEntry(viewEntry);
          setViewEntry(null);
        }}
        onViewFollowUp={(entry, followUp) => {
          setViewEntry(null);
          setViewFollow({ entry, followUp });
        }}
      />
      <EntryDialog open={Boolean(editEntry)} onOpenChange={(open) => !open && setEditEntry(null)} employeeId={employeeId} types={types} entry={editEntry} />
      <DestructiveConfirmDialog
        open={Boolean(deleteEntry)}
        onOpenChange={(open) => !open && setDeleteEntry(null)}
        title="Delete Entry"
        description="This permanently deletes the entry and its follow-ups. This action cannot be undone."
        confirmLabel="Delete entry"
        busyLabel="Deleting…"
        details={
          deleteEntry ? (
            <>
              <p className="font-medium">
                {deleteEntry.entryDate} · {deleteEntry.entryTypeName}
              </p>
              <p className="mt-0.5 text-muted-foreground">{deleteEntry.title}</p>
            </>
          ) : null
        }
        onConfirm={() => (deleteEntry ? removeEntry(deleteEntry) : false)}
      />
      <DestructiveConfirmDialog
        open={Boolean(deleteFollowUp)}
        onOpenChange={(open) => !open && setDeleteFollowUp(null)}
        title="Delete Follow-Up"
        description="This permanently deletes the follow-up and its notes, links, and attachments. This action cannot be undone."
        confirmLabel="Delete follow-up"
        busyLabel="Deleting…"
        details={
          deleteFollowUp ? (
            <p className="font-medium text-destructive">{deleteFollowUp.title}</p>
          ) : null
        }
        onConfirm={() => (deleteFollowUp ? removeFollowUp(deleteFollowUp) : false)}
      />
      <FollowUpDialog
        open={Boolean(followEntry)}
        onOpenChange={(open) => !open && setFollowEntry(null)}
        entryId={followEntry ?? ""}
        employeeId={employeeId}
      />
      <FollowUpDialog
        open={Boolean(editFollow)}
        onOpenChange={(open) => !open && setEditFollow(null)}
        entryId={editFollow?.entryId ?? ""}
        employeeId={employeeId}
        followUp={editFollow?.followUp}
      />
      <FollowUpViewDialog
        followUp={viewFollow?.followUp ?? null}
        context={
          viewFollow
            ? {
                entryTitle: viewFollow.entry.title,
                entryDate: viewFollow.entry.entryDate,
                entryTypeName: viewFollow.entry.entryTypeName,
                entryTypeColor: viewFollow.entry.entryTypeColor,
              }
            : undefined
        }
        onClose={() => {
          setViewFollow(null);
          clearFollowUpParam();
        }}
        onEdit={
          viewFollow
            ? () => {
                setEditFollow({ entryId: viewFollow.entry.id, followUp: viewFollow.followUp });
                setViewFollow(null);
                clearFollowUpParam();
              }
            : undefined
        }
      />
    </div>
  );
}

function EntryViewDialog({
  entry,
  employeeId,
  onClose,
  onEdit,
  onViewFollowUp,
}: {
  entry: EntryRecord | null;
  employeeId: string;
  onClose: () => void;
  onEdit: () => void;
  onViewFollowUp?: (entry: EntryRecord, followUp: FollowUpRecord) => void;
}) {
  const plainNote = entry ? entry.contentHtml.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").trim() : "";
  const timeline = useQuery({
    queryKey: ["timeline", employeeId],
    queryFn: () => api.timeline(employeeId),
    enabled: Boolean(entry),
  });
  const timelineNotes = timeline.data ?? [];

  return (
    <DialogFrame
      open={Boolean(entry)}
      onOpenChange={(open) => !open && onClose()}
      title={entry?.title || "Entry"}
      description={
        entry ? (
          <span className="inline-flex flex-wrap items-center gap-1.5">
            <span>{entry.entryDate}</span>
            <span aria-hidden>·</span>
            <span>{entry.entryTypeName}</span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="size-1.5 shrink-0 rounded-full"
                style={{ background: SENTIMENT_DOT[entry.sentiment] }}
                aria-hidden
              />
              {entry.sentiment}
            </span>
          </span>
        ) : undefined
      }
    >
      {entry ? (
        <div className="space-y-5">
          <section>
            <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Note</h3>
            {plainNote ? (
              <div
                className="fn-prose mt-2 rounded-lg border border-border bg-background/60 px-4 py-3 text-sm leading-relaxed [overflow-wrap:anywhere]"
                dangerouslySetInnerHTML={{ __html: entry.contentHtml }}
              />
            ) : (
              <p className="mt-2 rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted-foreground">
                No note was added for this entry.
              </p>
            )}
          </section>

          {entry.links.length > 0 ? (
            <section>
              <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Links</h3>
              <LinkChips links={entry.links} />
            </section>
          ) : null}

          {entry.attachments.length > 0 ? (
            <section>
              <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Attachments</h3>
              <AttachmentPills files={entry.attachments} />
            </section>
          ) : null}

          {entry.followUps.length > 0 ? (
            <section>
              <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Follow-Ups</h3>
              <ul className="mt-2 divide-y divide-border overflow-hidden rounded-lg border border-border">
                {entry.followUps.map((followUp) => {
                  const overdue = followUp.status !== "Solved" && isOverdue(followUp.dueDate);
                  return (
                    <li key={followUp.id} className="text-sm">
                      <Button
                        type="button"
                        variant="ghost"
                        className="h-auto w-full items-center justify-between gap-3 rounded-none px-3 py-2 text-left font-normal"
                        aria-label={`View follow-up ${followUp.title}`}
                        onClick={() => onViewFollowUp?.(entry, followUp)}
                      >
                        <span className={cn("min-w-0 truncate", overdue && "font-semibold text-destructive")}>
                          {followUp.title}
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                          {followUp.dueDate ? <span className="mono">Due {followUp.dueDate}</span> : null}
                          <span
                            className={cn(
                              "rounded-full border px-2 py-0.5",
                              followUp.status === "Solved" ? "border-border" : "border-transparent bg-muted text-foreground",
                            )}
                          >
                            {followUp.status}
                          </span>
                          <ChevronRight className="size-4 shrink-0" aria-hidden />
                        </span>
                      </Button>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          <section>
            <h3 className="text-xs font-medium tracking-[0.04em] text-muted-foreground">Timeline</h3>
            {timeline.isLoading ? (
              <div className="mt-2 space-y-3" role="status" aria-label="Loading timeline…">
                <div className="h-3.5 w-24 animate-pulse rounded bg-muted" />
                <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                <span className="sr-only">Loading timeline…</span>
              </div>
            ) : timelineNotes.length > 0 ? (
              <ol className="relative mt-3 ml-1.5 max-h-52 space-y-4 overflow-y-auto border-l border-border pl-5 pr-1">
                {timelineNotes.map((item) => (
                  <li key={item.id} className="relative">
                    <span
                      className="absolute -left-[1.5625rem] top-1.5 size-2.5 rounded-full border-2 border-background bg-foreground"
                      aria-hidden
                    />
                    <time dateTime={item.noteDate} className="mono text-xs font-semibold text-muted-foreground">
                      {formatDMY(item.noteDate)}
                    </time>
                    <p className="mt-0.5 whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{item.note}</p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 rounded-lg border border-dashed border-border px-4 py-4 text-center text-sm text-muted-foreground">
                No timeline notes yet.
              </p>
            )}
          </section>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button type="button" onClick={onEdit}>
              Edit entry
            </Button>
          </div>
        </div>
      ) : null}
    </DialogFrame>
  );
}

function FollowUpPanel({
  followUps,
  entry,
  employeeId,
  compact = false,
  expanded,
  onExpandedChange,
  onView,
  onEdit,
  onDelete,
}: {
  followUps: FollowUpRecord[];
  entry: EntryRecord;
  employeeId: string;
  compact?: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onView: (followUp: FollowUpRecord) => void;
  onEdit: (followUp: FollowUpRecord) => void;
  onDelete: (followUp: FollowUpRecord) => void;
}) {
  const openCount = followUps.filter((followUp) => followUp.status !== "Solved").length;

  return (
    <Collapsible
      open={expanded}
      onOpenChange={onExpandedChange}
      className={cn(
        "overflow-hidden rounded-lg border border-border bg-muted/40",
        compact ? "mt-2" : "mt-4",
      )}
    >
      <CollapsibleTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className={cn(
            "flex h-auto w-full items-center justify-between gap-3 rounded-none border-border/70 px-3 font-normal hover:bg-muted/60",
            compact ? "py-1" : "py-1.5",
            expanded && "border-b",
          )}
        >
          <span className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.04em] text-muted-foreground">
            <ChevronRight
              className={cn("size-3.5 transition-transform", expanded && "rotate-90")}
              aria-hidden
            />
            Follow-Ups
          </span>
          <span className="mono text-[10px] text-muted-foreground">
            {openCount === 0 ? "All solved" : `${openCount} open`}
          </span>
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="divide-y divide-border/70">
        {followUps.map((followUp) => {
          const overdue = followUp.status !== "Solved" && isOverdue(followUp.dueDate);
          return (
            <li key={followUp.id} className={cn(compact ? "px-2.5 py-1.5" : "px-3 py-2.5")}>
              <div className={cn("flex flex-wrap items-center", compact ? "gap-x-3 gap-y-1.5" : "gap-x-4 gap-y-2")}>
                <StatusToggle followUp={followUp} employeeId={employeeId} entry={entry} />
                <div className="min-w-0 flex-1">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <p className={cn("truncate text-sm", overdue && "font-semibold text-destructive")}>
                      {followUp.title}
                    </p>
                    <AttachmentIndicator files={followUp.attachments} />
                    <LinkIndicator links={followUp.links} />
                  </div>
                  <p className={cn("mono mt-0.5 text-[11px]", overdue ? "text-destructive" : "text-muted-foreground")}>
                    {followUp.dueDate ? `due ${followUp.dueDate}` : "no due date"}
                    {overdue ? " · Overdue" : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5 opacity-60 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`View ${followUp.title}`}
                        onClick={() => onView(followUp)}
                      >
                        <Eye className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>View follow-up</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Edit ${followUp.title}`}
                        onClick={() => onEdit(followUp)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Edit follow-up</TooltipContent>
                  </Tooltip>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon-sm"
                        aria-label={`Delete ${followUp.title}`}
                        onClick={() => onDelete(followUp)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Delete follow-up</TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </li>
          );
        })}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
