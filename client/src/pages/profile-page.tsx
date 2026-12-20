import { FOLLOW_UP_STATUSES, formatDMY } from "@fieldnotes/shared";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ApiError, api, downloadFile } from "@/lib/api";
import { cn } from "@/lib/utils";
import { usePersistentState } from "@/lib/use-persistent-state";
import { BlurFade } from "@/components/ui/blur-fade";
import { ENTRY_LIMITS, EntryDialog, EntryFeed } from "@/components/records";
import { EntryFeedSkeleton, ProfileSkeleton } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { Reasoning, ReasoningContent, ReasoningTrigger } from "@/components/ui/reasoning";
import { Suggestion, Suggestions } from "@/components/ui/suggestion";
import { Streamdown } from "streamdown";
import { EmployeeDialog } from "@/pages/employees-page";
import { DatePicker } from "@/components/date-picker";
import { Menu, MenuItem, SelectMenu, useDocumentTitle } from "@/components/ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Message, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message";
import {
  ChainOfThought,
  ChainOfThoughtContent,
  ChainOfThoughtHeader,
  ChainOfThoughtStep,
} from "@/components/ui/chain-of-thought";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Field as FormField, FieldLabel } from "@/components/ui/field";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { ChatMessage } from "@fieldnotes/shared";
import { CalendarDays, Circle, Copy, Download, FileCode, FilePlus, FileText, ListChecks, Loader2, MessageCircle, Pencil, Send, X, type LucideIcon } from "lucide-react";

export function ProfilePage() {
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const highlight = params.get("entry");
  const openFollowUpId = params.get("followUp");
  const employee = useQuery({ queryKey: ["employee", id], queryFn: () => api.employee(id) });
  const types = useQuery({ queryKey: ["entry-types"], queryFn: () => api.entryTypes(true) });
  const aiSettings = useQuery({ queryKey: ["ai-settings"], queryFn: api.aiSettings });
  const aiEnabled = aiSettings.data?.enabled ?? false;
  const [entryTypeId, setEntryTypeId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [followUpStatus, setFollowUpStatus] = useState("");
  const queryFrom = from;
  const queryTo = to;
  const hasFilters = Boolean(entryTypeId || queryFrom || queryTo || followUpStatus);
  const hasInput = Boolean(entryTypeId || from || to || followUpStatus);
  const clearFilters = () => {
    setEntryTypeId("");
    setFrom("");
    setTo("");
    setFollowUpStatus("");
    setEntryPage(1);
  };
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [entryPage, setEntryPage] = useState(1);
  const [entryLimit, setEntryLimit] = usePersistentState<(typeof ENTRY_LIMITS)[number]>(
    "fieldnotes:entry-limit",
    "25",
    (value): value is (typeof ENTRY_LIMITS)[number] =>
      ENTRY_LIMITS.includes(value as (typeof ENTRY_LIMITS)[number]),
  );
  const entryPageSize = Number(entryLimit);
  const entries = useQuery({
    queryKey: ["entries", id, { entryTypeId, from: queryFrom, to: queryTo, followUpStatus, page: entryPage, pageSize: entryPageSize, highlight }],
    queryFn: () =>
      api.entries(id, {
        entryTypeId,
        from: queryFrom,
        to: queryTo,
        followUpStatus,
        limit: entryPageSize,
        offset: (entryPage - 1) * entryPageSize,
        include: highlight ?? undefined,
      }),
    enabled: Boolean(id),
  });
  const totalEntries = entries.data?.total ?? 0;
  const entryTotalPages = Math.max(1, Math.ceil(totalEntries / entryPageSize));
  const currentEntryPage = Math.min(entryPage, entryTotalPages);

  useEffect(() => {
    if (entryPage > entryTotalPages) setEntryPage(entryTotalPages);
  }, [entryPage, entryTotalPages]);

  useDocumentTitle(employee.data?.fullName ?? "Employee");

  useEffect(() => {
    if (!highlight || !entries.data) return;
    const node = document.getElementById(`entry-${highlight}`);
    if (!node) return;
    node.scrollIntoView({ behavior: "smooth", block: "start" });
    node.classList.add("fn-highlight");
    const timer = window.setTimeout(() => node.classList.remove("fn-highlight"), 2400);
    return () => window.clearTimeout(timer);
  }, [highlight, entries.data]);

  const exportRecords = async (format: "pdf" | "md") => {
    setExporting(true);
    try {
      const params = new URLSearchParams({ format });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      await downloadFile(`/api/employees/${id}/export?${params.toString()}`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Export failed.");
    } finally {
      setExporting(false);
    }
  };

  if (employee.isLoading) {
    return (
      <BlurFade>
        <ProfileSkeleton />
      </BlurFade>
    );
  }
  if (employee.isError || !employee.data) return <p className="text-sm">This employee could not be found.</p>;

  const person = employee.data;
  const activeTypes = (types.data ?? []).filter((type) => type.isActive);
  const meta = [
    person.employeeCode,
    person.roleTitle,
    person.departmentOrTier,
    person.email,
    person.joinDate ? `Joined ${formatDMY(person.joinDate)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <BlurFade>
      <Breadcrumb>
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link to="/employees">Employees</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>{person.fullName}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{person.fullName}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{meta || "No role recorded"}{person.status === "archived" ? " · Archived" : ""}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Edit"
                onClick={() => setEditing(true)}
              >
                <Pencil className="size-4" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Edit</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex">
                <Menu
                  trigger={
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={exporting ? "Exporting…" : "Export"}
                      disabled={exporting}
                    >
                      {exporting ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden />
                      ) : (
                        <Download className="size-4" aria-hidden />
                      )}
                    </Button>
                  }
                >
                  <MenuItem onSelect={() => void exportRecords("pdf")}>
                    <FileText className="size-4" aria-hidden />
                    PDF
                  </MenuItem>
                  <MenuItem onSelect={() => void exportRecords("md")}>
                    <FileCode className="size-4" aria-hidden />
                    MD
                  </MenuItem>
                </Menu>
              </span>
            </TooltipTrigger>
            <TooltipContent>{exporting ? "Exporting…" : "Export (PDF or MD, From/To dates)"}</TooltipContent>
          </Tooltip>
          {aiEnabled ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  aria-label="Ask"
                  onClick={() => setAskOpen(true)}
                >
                  <MessageCircle className="size-4" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Ask</TooltipContent>
            </Tooltip>
          ) : null}
          {person.status !== "archived" ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  size="icon"
                  aria-label="Add entry"
                  onClick={() => setAdding(true)}
                >
                  <FilePlus className="size-4" aria-hidden />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Add entry</TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <ProfileStat
          icon={FileText}
          label="Entries"
          value={String(person.entryCount)}
          hint={person.entryCount === 0 ? "No entries yet" : "Total logged"}
        />
        <ProfileStat
          icon={ListChecks}
          label="Open Follow-Ups"
          value={String(person.openFollowUps)}
          hint={
            person.overdueFollowUps > 0
              ? `${person.overdueFollowUps} overdue`
              : person.openFollowUps > 0
                ? "Nothing overdue"
                : "All caught up"
          }
          tone={person.overdueFollowUps > 0 ? "destructive" : "default"}
        />
        <ProfileStat
          icon={CalendarDays}
          label="Last Entry"
          value={person.lastReviewDate ?? "—"}
          hint={person.lastReviewDate ? "Most recent entry" : "No entries yet"}
          mono
        />
      </dl>
      <div className="mt-6 flex flex-wrap items-start gap-2">
        <FormField className="w-52 gap-1.5">
          <FieldLabel className="text-xs font-normal text-muted-foreground">Entry Type</FieldLabel>
          <SelectMenu
            ariaLabel="Filter by entry type"
            value={entryTypeId}
            onValueChange={(value) => { setEntryTypeId(value); setEntryPage(1); }}
            options={[
              { value: "", label: "All entry types" },
              ...activeTypes.map((type) => ({ value: type.id, label: type.name })),
            ]}
            className="w-52"
          />
        </FormField>
        <FormField className="w-40 gap-1.5">
          <FieldLabel className="text-xs font-normal text-muted-foreground">From</FieldLabel>
          <DatePicker ariaLabel="Filter from date" value={from} onChange={(value) => { setFrom(value); setEntryPage(1); }} placeholder="Any date" className="w-40" />
        </FormField>
        <FormField className="w-40 gap-1.5">
          <FieldLabel className="text-xs font-normal text-muted-foreground">To</FieldLabel>
          <DatePicker ariaLabel="Filter to date" value={to} onChange={(value) => { setTo(value); setEntryPage(1); }} placeholder="Any date" className="w-40" />
        </FormField>
        <FormField className="w-40 gap-1.5">
          <FieldLabel className="text-xs font-normal text-muted-foreground">Follow-Up</FieldLabel>
          <SelectMenu
            ariaLabel="Filter by follow-up status"
            value={followUpStatus}
            onValueChange={(value) => { setFollowUpStatus(value); setEntryPage(1); }}
            options={[
              { value: "", label: "Any follow-up" },
              ...FOLLOW_UP_STATUSES.map((status) => ({ value: status, label: status })),
            ]}
            className="w-40"
          />
        </FormField>
        {hasInput ? (
          <Button type="button" variant="ghost" size="sm" className="mt-5" onClick={clearFilters}>
            Clear filters
          </Button>
        ) : null}
        {entries.isFetching ? <span className="mt-8 text-xs text-muted-foreground">Updating…</span> : null}
      </div>
      <div className="mt-2">
        {entries.isLoading ? <EntryFeedSkeleton rows={2} label="Loading entries…" /> : null}
        {entries.isError ? (
          <div className="flex flex-wrap items-center gap-3 py-4 text-sm">
            <span>Entries could not be loaded.</span>
            <Button type="button" variant="outline" size="sm" onClick={() => void entries.refetch()}>
              Try again
            </Button>
          </div>
        ) : null}
        {entries.data ? (
          <EntryFeed
            employeeId={id}
            entries={entries.data.items}
            totalEntries={entries.data.total}
            page={currentEntryPage}
            pageSize={entryPageSize}
            onPageChange={setEntryPage}
            onPageSizeChange={(size) => {
              setEntryLimit(String(size) as (typeof ENTRY_LIMITS)[number]);
              setEntryPage(1);
            }}
            types={types.data ?? []}
            filtersActive={hasFilters}
            openFollowUpId={openFollowUpId}
          />
        ) : null}
      </div>
      <EntryDialog open={adding && person.status !== "archived"} onOpenChange={setAdding} employeeId={id} types={types.data ?? []} />
      <EmployeeDialog open={editing} onOpenChange={setEditing} person={person} />
      {aiEnabled ? <AiSheet open={askOpen} onOpenChange={setAskOpen} employeeId={id} employeeName={person.fullName} /> : null}
    </BlurFade>
  );
}

function ProfileStat({
  icon: Icon,
  label,
  value,
  hint,
  mono,
  tone = "default",
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  mono?: boolean;
  tone?: "default" | "destructive";
}) {
  const destructive = tone === "destructive";
  return (
    <Card className="relative gap-0 p-3">
      <span
        aria-hidden
        className={cn(
          "absolute right-3 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md border border-border bg-muted/50 text-muted-foreground",
          destructive && "border-destructive/20 bg-destructive/5 text-destructive",
        )}
      >
        <Icon className="size-3.5" />
      </span>
      <dt className="pr-10 text-[11px] font-medium uppercase tracking-[0.08em] text-muted-foreground">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 pr-10">
        <span className={cn("text-xl font-medium leading-none tracking-tight", mono && "mono text-lg")}>{value}</span>
        {hint ? (
          <span className={cn("text-xs text-muted-foreground", destructive && "text-destructive")}>{hint}</span>
        ) : null}
      </dd>
    </Card>
  );
}

type ChatTurn = ChatMessage & { reasoning?: string; durationMs?: number; truncatedHistory?: boolean };

function AiSheet({
  open,
  onOpenChange,
  employeeId,
  employeeName,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  employeeName: string;
}) {
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const suggestions = [
    "Summarize this employee",
    "What are the open follow-ups?",
    "List recent entries",
    "Show overdue items",
  ];

  const send = async (prompt = draft) => {
    const content = prompt.trim();
    if (!content || pending) return;
    const previous = messages;
    const trimmed = messages.length > 19;
    const history: ChatTurn[] = [
      ...messages.slice(-19),
      { role: "user", content },
    ];
    setMessages(history);
    setDraft("");
    setPending(true);
    setError("");
    try {
      const result = await api.chat(
        employeeId,
        history.map(({ role, content: text }) => ({ role, content: text })),
      );
      setMessages([
        ...history,
        {
          role: "assistant",
          content: result.reply,
          reasoning: result.reasoning,
          durationMs: result.durationMs,
          truncatedHistory: trimmed || undefined,
        },
      ]);
    } catch (caught) {
      setMessages(previous);
      setDraft(content);
      setError(caught instanceof ApiError ? caught.message : "The question could not be answered.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[min(760px,calc(100dvh-2rem))] w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[750px]"
      >
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div>
            <DialogTitle className="text-lg font-medium tracking-tight">Ask about {employeeName}</DialogTitle>
            <DialogDescription className="mt-1 text-sm text-muted-foreground">
              Answers use only this employee’s notes, follow-ups, links, and file text.
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label="Close">
              <X className="size-4" />
            </Button>
          </DialogClose>
        </div>

        <MessageScrollerProvider autoScroll>
          <MessageScroller className="min-h-0 flex-1">
            <MessageScrollerViewport className="px-5 py-4">
              <MessageScrollerContent className="gap-4">
                {messages.some((message) => message.truncatedHistory) ? (
                  <MessageScrollerItem messageId="truncated-notice">
                    <p className="px-3 text-center text-xs text-muted-foreground">
                      Earlier messages were omitted to fit the conversation context.
                    </p>
                  </MessageScrollerItem>
                ) : null}
                {messages.length === 0 ? (
                  <MessageScrollerItem messageId="empty" className="flex min-h-full items-center justify-center">
                    <p className="max-w-md text-center text-sm text-muted-foreground">
                      Ask about reviews, coaching, tickets, or open follow-ups.
                    </p>
                  </MessageScrollerItem>
                ) : (
                  messages.map((message, index) => (
                    <MessageScrollerItem
                      key={index}
                      messageId={`${message.role}-${index}`}
                      scrollAnchor={message.role === "user"}
                    >
                      {message.role === "user" ? (
                        <Message align="end">
                          <MessageContent>
                            <MessageHeader className="justify-end">You</MessageHeader>
                            <Bubble align="end" variant="muted">
                              <BubbleContent>{message.content}</BubbleContent>
                            </Bubble>
                          </MessageContent>
                        </Message>
                      ) : (
                        <Message align="start">
                          <MessageContent className="gap-2">
                            <MessageHeader>FieldNotes</MessageHeader>
                            {message.reasoning ? (
                              <Reasoning
                                className="px-3"
                                duration={
                                  message.durationMs ? Math.max(1, Math.round(message.durationMs / 1000)) : undefined
                                }
                              >
                                <ReasoningTrigger />
                                <ReasoningContent text={message.reasoning} />
                              </Reasoning>
                            ) : null}
                            <ChainOfThought className="px-3">
                              <ChainOfThoughtHeader>Reviewed employee record in 3 steps</ChainOfThoughtHeader>
                              <ChainOfThoughtContent>
                                <ChainOfThoughtStep label="Read employee profile and record metadata" />
                                <ChainOfThoughtStep label="Reviewed entries, follow-ups, notes, and links" />
                                <ChainOfThoughtStep label="Prepared answer from the available record" />
                              </ChainOfThoughtContent>
                            </ChainOfThought>
                            <Streamdown
                              className="fn-prose min-w-0 px-3 text-sm leading-relaxed"
                              mode="static"
                              parseIncompleteMarkdown={false}
                            >
                              {message.content}
                            </Streamdown>
                            <MessageFooter>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label="Copy reply"
                                    onClick={() => {
                                      void navigator.clipboard.writeText(message.content);
                                      toast.success("Copied to clipboard.");
                                    }}
                                  >
                                    <Copy className="size-4" aria-hidden />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent>Copy</TooltipContent>
                              </Tooltip>
                            </MessageFooter>
                          </MessageContent>
                        </Message>
                      )}
                    </MessageScrollerItem>
                  ))
                )}
                {pending ? (
                  <MessageScrollerItem messageId="pending">
                    <Message align="start">
                      <MessageContent className="gap-2">
                        <MessageHeader>FieldNotes</MessageHeader>
                        <Reasoning className="px-3" isStreaming>
                          <ReasoningTrigger />
                        </Reasoning>
                        <ChainOfThought className="px-3" defaultOpen>
                          <ChainOfThoughtHeader icon={Loader2} status="running">
                            Researching employee record…
                          </ChainOfThoughtHeader>
                          <ChainOfThoughtContent>
                            <ChainOfThoughtStep
                              icon={Loader2}
                              status="running"
                              label="Reading employee profile and record metadata"
                            />
                            <ChainOfThoughtStep
                              icon={Circle}
                              status="pending"
                              label="Reviewing entries, follow-ups, notes, and links"
                            />
                            <ChainOfThoughtStep
                              icon={Circle}
                              status="pending"
                              label="Preparing answer from the available record"
                            />
                          </ChainOfThoughtContent>
                        </ChainOfThought>
                        <div className="mx-3 space-y-2 rounded-lg border border-border bg-card p-3" role="status">
                          <Skeleton className="h-3.5 w-full" aria-hidden />
                          <Skeleton className="h-3.5 w-5/6" aria-hidden />
                          <Skeleton className="h-3.5 w-2/3" aria-hidden />
                          <span className="sr-only">Reading this record…</span>
                        </div>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                ) : null}
                {error ? (
                  <MessageScrollerItem messageId="error">
                    <p className="px-3 text-sm text-destructive" role="alert">
                      {error}
                    </p>
                  </MessageScrollerItem>
                ) : null}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>

        <form
          className="space-y-3 border-t border-border p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void send();
          }}
        >
          <Suggestions className="pb-0.5">
            {suggestions.map((suggestion) => (
              <Suggestion
                key={suggestion}
                disabled={pending}
                onClick={() => void send(suggestion)}
              >
                {suggestion}
              </Suggestion>
            ))}
          </Suggestions>
          <InputGroup className="bg-card">
            <InputGroupInput
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder={pending ? "Reading this record…" : "Ask a question"}
              disabled={pending}
              aria-label="Question"
            />
            <InputGroupAddon align="inline-end">
              <InputGroupButton
                type="submit"
                variant="default"
                size="icon-sm"
                aria-label={pending ? "Asking…" : "Ask"}
                disabled={pending || !draft.trim()}
              >
                {pending ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  <Send className="size-4" aria-hidden />
                )}
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
