import { AI_PRESETS, DEEPSEEK_MODEL_DETAILS, formatBytes, type AiProvider, type EntryTypeRecord } from "@fieldnotes/shared";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Info, Trash2, X } from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { ApiError, api, downloadFile } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { BlurFade } from "@/components/ui/blur-fade";
import { ColorPicker } from "@/components/color-picker";
import { DestructiveConfirmDialog } from "@/components/destructive-confirm-dialog";
import { Field, SelectMenu, TextInput, useDocumentTitle } from "@/components/ui";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";

const SECTIONS = ["Security", "Entry Types", "AI", "Backup"] as const;
type Section = (typeof SECTIONS)[number];

export function SettingsPage() {
  useDocumentTitle("Settings");
  const [section, setSection] = useState<Section>("Security");
  return (
    <BlurFade>
      <h1 className="text-2xl font-medium tracking-tight">Settings</h1>
      <p className="mt-1 text-sm text-muted-foreground">Workspace, entry types, AI, and backups.</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[180px_minmax(0,48rem)]">
        <nav className="flex gap-2 overflow-x-auto lg:flex-col lg:gap-1">
          {SECTIONS.map((item) => (
            <Button
              key={item}
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setSection(item)}
              className={cn(
                "h-auto justify-start rounded-md px-2 py-1.5 text-left text-sm font-normal",
                section === item ? "bg-muted text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {item}
            </Button>
          ))}
        </nav>
        <div>
          {section === "Security" ? <SecuritySection /> : null}
          {section === "Entry Types" ? <EntryTypeSection /> : null}
          {section === "AI" ? <AiSection /> : null}
          {section === "Backup" ? <BackupSection /> : null}
        </div>
      </div>
    </BlurFade>
  );
}

function SecuritySection() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const settings = useQuery({ queryKey: ["settings"], queryFn: api.settings });
  const [idle, setIdle] = useState("480");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");

  useEffect(() => {
    if (settings.data) setIdle(String(settings.data.idleMinutes));
  }, [settings.data]);

  const saveIdle = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await api.saveIdle(Number(idle));
      await queryClient.invalidateQueries({ queryKey: ["settings"] });
      toast.success("Idle timeout saved.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The timeout could not be saved.");
    }
  };

  const savePassword = async (event: FormEvent) => {
    event.preventDefault();
    if (next !== confirm) {
      toast.error("The new passphrases don’t match.");
      return;
    }
    try {
      await api.changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      toast.success("Passphrase changed.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The passphrase could not be changed.");
    }
  };

  const lock = async () => {
    await api.lock();
    queryClient.clear();
    navigate("/login");
  };

  return (
    <section className="space-y-8">
      <form onSubmit={savePassword} className="space-y-4">
        <h2 className="text-lg font-medium">Passphrase</h2>
        <Field label="Current passphrase">
          <TextInput type="password" value={current} onChange={(event) => setCurrent(event.target.value)} autoComplete="current-password" required />
        </Field>
        <Field label="New passphrase">
          <TextInput type="password" value={next} onChange={(event) => setNext(event.target.value)} autoComplete="new-password" minLength={4} required />
        </Field>
        <Field label="Confirm new passphrase">
          <TextInput type="password" value={confirm} onChange={(event) => setConfirm(event.target.value)} autoComplete="new-password" minLength={4} required />
        </Field>
        <Button>Change passphrase</Button>
      </form>
      <form onSubmit={saveIdle} className="space-y-4">
        <h2 className="text-lg font-medium">Session</h2>
        <Field label="Idle timeout" hint="Minutes before a quiet session signs out. Between 5 and 10080.">
          {settings.isLoading ? (
            <Skeleton className="h-9 w-40 rounded-md" aria-label="Loading idle timeout" />
          ) : (
            <TextInput type="number" min={5} max={10080} value={idle} onChange={(event) => setIdle(event.target.value)} className="max-w-40" />
          )}
        </Field>
        <div className="flex gap-2">
          <Button>Save timeout</Button>
          <Button type="button" variant="outline" onClick={() => void lock()}>
            Lock session now
          </Button>
        </div>
      </form>
    </section>
  );
}

function EntryTypeSection() {
  const queryClient = useQueryClient();
  const types = useQuery({ queryKey: ["entry-types"], queryFn: () => api.entryTypes(true) });
  const [name, setName] = useState("");
  const [color, setColor] = useState("#64748b");
  const [notice, setNotice] = useState<{ tone: "info" | "error"; message: string } | null>(null);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["entry-types"] }),
      queryClient.invalidateQueries({ queryKey: ["entries"] }),
      queryClient.invalidateQueries({ queryKey: ["follow-ups"] }),
    ]);
  };

  const handleChanged = async () => {
    setNotice(null);
    await refresh();
  };

  const create = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await api.createEntryType({ name, color });
      setName("");
      setColor("#64748b");
      await refresh();
      toast.success("Entry type added.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The entry type could not be added.");
    }
  };

  const allTypes = types.data ?? [];

  const move = async (index: number, direction: -1 | 1) => {
    const next = index + direction;
    if (next < 0 || next >= allTypes.length) return;
    const ids = allTypes.map((type) => type.id);
    const [item] = ids.splice(index, 1);
    ids.splice(next, 0, item);
    try {
      await api.reorderEntryTypes(ids);
      await refresh();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The order could not be saved.");
    }
  };

  const remove = async (type: EntryTypeRecord) => {
    try {
      const result = await api.deleteEntryType(type.id);
      await refresh();
      if (result.action === "deactivated") {
        const entriesLabel = `${result.usageCount} ${result.usageCount === 1 ? "entry" : "entries"}`;
        setNotice({
          tone: "info",
          message: `“${type.name}” can’t be deleted because it is used by ${entriesLabel}. It was deactivated instead.`,
        });
      } else {
        setNotice({ tone: "info", message: `“${type.name}” was deleted.` });
      }
    } catch (error) {
      const message = error instanceof ApiError ? error.message : "The entry type could not be deleted.";
      setNotice({ tone: "error", message });
      toast.error(message);
    }
  };

  return (
    <section>
      <h2 className="text-lg font-medium">Entry Types</h2>
      {notice ? (
        <div
          role="status"
          className={cn(
            "mt-4 flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm",
            notice.tone === "error" ? "border-destructive/30 bg-destructive/5" : "border-foreground/15 bg-muted",
          )}
        >
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
            <p>{notice.message}</p>
          </div>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="size-7 shrink-0"
                aria-label="Dismiss message"
                onClick={() => setNotice(null)}
              >
                <X className="size-3.5" aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Dismiss</TooltipContent>
          </Tooltip>
        </div>
      ) : null}
      {types.isLoading ? (
        <div className="mt-4 space-y-3 border-y border-border py-3" role="status">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="flex flex-wrap items-center gap-2" aria-hidden>
              <Skeleton className="size-2 rounded-full" />
              <Skeleton className="h-9 w-56 rounded-md" />
              <Skeleton className="h-9 w-24 rounded-md" />
              <Skeleton className="h-8 w-16 rounded-md" />
              <Skeleton className="h-8 w-20 rounded-md" />
              <Skeleton className="ml-auto size-9 rounded-md" />
              <Skeleton className="size-9 rounded-md" />
              <Skeleton className="size-9 rounded-md" />
            </div>
          ))}
          <span className="sr-only">Loading entry types…</span>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {allTypes.map((type, index) => (
            <TypeRow
              key={type.id}
              type={type}
              index={index}
              total={allTypes.length}
              onMove={move}
              onChanged={handleChanged}
              onDelete={() => void remove(type)}
            />
          ))}
        </ul>
      )}
      <form onSubmit={create} className="mt-6 grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <Field label="New type">
          <TextInput value={name} onChange={(event) => setName(event.target.value)} required />
        </Field>
        <Field label="Color">
          <ColorPicker value={color} onChange={setColor} label="New entry type color" />
        </Field>
        <Button>Add type</Button>
      </form>
    </section>
  );
}

function TypeRow({
  type,
  index,
  total,
  onMove,
  onChanged,
  onDelete,
}: {
  type: EntryTypeRecord;
  index: number;
  total: number;
  onMove: (index: number, direction: -1 | 1) => void;
  onChanged: () => Promise<void> | void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(type.name);
  const [color, setColor] = useState(type.color);
  const dirty = name.trim() !== type.name || color.toLowerCase() !== type.color.toLowerCase();

  useEffect(() => {
    setName(type.name);
    setColor(type.color);
  }, [type.name, type.color]);

  const save = async () => {
    try {
      await api.updateEntryType(type.id, { name, color });
      await onChanged();
      toast.success("Entry type saved.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The entry type could not be saved.");
    }
  };

  const toggle = async () => {
    try {
      await api.updateEntryType(type.id, { isActive: !type.isActive });
      await onChanged();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The entry type could not be updated.");
    }
  };

  return (
    <li className={cn("flex flex-wrap items-center gap-2 py-3", !type.isActive && "bg-muted/20")}>
      <span className={cn("size-2 rounded-full", !type.isActive && "opacity-40")} style={{ background: color }} aria-hidden />
      <TextInput
        value={name}
        onChange={(event) => setName(event.target.value)}
        className={cn("max-w-xs", !type.isActive && "text-muted-foreground")}
      />
      <ColorPicker value={color} onChange={setColor} label={`${type.name} color`} />
      <Button
        type="button"
        variant={dirty ? "default" : "outline"}
        size="sm"
        onClick={() => void save()}
      >
        Save
      </Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-pressed={type.isActive}
            className={cn(!type.isActive && "border-dashed bg-muted text-muted-foreground")}
            onClick={() => void toggle()}
          >
            <span
              className={cn("size-1.5 rounded-full", type.isActive ? "bg-foreground" : "border border-muted-foreground")}
              aria-hidden
            />
            {type.isActive ? "Active" : "Inactive"}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{type.isActive ? "Deactivate entry type" : "Activate entry type"}</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move ${type.name} up`}
            disabled={index === 0}
            onClick={() => void onMove(index, -1)}
          >
            <ArrowUp className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Move up</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Move ${type.name} down`}
            disabled={index === total - 1}
            onClick={() => void onMove(index, 1)}
          >
            <ArrowDown className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Move down</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="destructive"
            size="icon"
            aria-label={`Delete ${type.name}`}
            onClick={onDelete}
          >
            <Trash2 className="size-4" aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Delete entry type</TooltipContent>
      </Tooltip>
    </li>
  );
}

function AiSection() {
  const query = useQuery({ queryKey: ["ai-settings"], queryFn: api.aiSettings });
  const queryClient = useQueryClient();
  const [enabled, setEnabled] = useState(true);
  const [provider, setProvider] = useState<AiProvider>("deepseek");
  const [model, setModel] = useState("deepseek-flash");
  const [apiKey, setApiKey] = useState("");
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!query.data) return;
    setEnabled(query.data.enabled);
    setProvider(query.data.provider);
    setModel(query.data.model);
  }, [query.data]);

  const presets = AI_PRESETS[provider];
  const deepseekDetail = provider === "deepseek" ? DEEPSEEK_MODEL_DETAILS[model] : undefined;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    try {
      await api.saveAi({ provider, model, apiKey: apiKey || undefined });
      setApiKey("");
      await queryClient.invalidateQueries({ queryKey: ["ai-settings"] });
      toast.success("AI settings saved.");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "AI settings could not be saved.");
    }
  };

  const toggleEnabled = async (checked: boolean) => {
    if (!query.data) return;
    setEnabled(checked);
    try {
      await api.saveAi({
        enabled: checked,
        provider: query.data.provider,
        model: query.data.model,
      });
      await queryClient.invalidateQueries({ queryKey: ["ai-settings"] });
      toast.success(checked ? "AI turned on." : "AI turned off.");
    } catch (error) {
      setEnabled(!checked);
      toast.error(error instanceof ApiError ? error.message : "AI could not be updated.");
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const result = await api.testAi();
      toast.success(`Connection works. Reply: ${result.reply}`);
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "The connection test failed.");
    } finally {
      setTesting(false);
    }
  };

  if (query.isLoading) {
    return (
      <div className="space-y-4" role="status">
        <h2 className="text-lg font-medium">AI</h2>
        <div aria-hidden>
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="mt-3 h-8 w-48 rounded-md" />
          <div className="mt-4">
            <Skeleton className="mb-1.5 h-4 w-16" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
          <div className="mt-4">
            <Skeleton className="mb-1.5 h-4 w-28" />
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="mt-1.5 h-3 w-44" />
          </div>
          <div className="mt-4">
            <Skeleton className="mb-1.5 h-4 w-16" />
            <Skeleton className="h-9 w-full rounded-md" />
            <Skeleton className="mt-1.5 h-3 w-40" />
          </div>
          <div className="mt-4 flex gap-2">
            <Skeleton className="h-9 w-36 rounded-md" />
            <Skeleton className="h-9 w-32 rounded-md" />
          </div>
        </div>
        <span className="sr-only">Loading AI settings…</span>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <h2 className="text-lg font-medium">AI</h2>
      <p className="text-sm text-muted-foreground">
        The key is encrypted on this computer. {query.data?.hasKey ? "A key is already saved." : "No key saved yet."}
      </p>
      <div className="flex items-center justify-between gap-4 rounded-lg border border-border bg-muted/30 px-3 py-2.5">
        <div>
          <Label htmlFor="ai-enabled" className="text-sm font-medium">
            Enable AI assistant
          </Label>
          <p className="mt-0.5 text-xs text-muted-foreground">
            When off, the Ask button is hidden on employee pages.
          </p>
        </div>
        <Switch
          id="ai-enabled"
          checked={enabled}
          onCheckedChange={(checked) => void toggleEnabled(checked)}
          aria-label="Enable AI assistant"
        />
      </div>
      <div className="inline-flex rounded-md border border-border p-0.5">
        {(["deepseek", "openrouter"] as const).map((item) => (
          <Button
            key={item}
            type="button"
            variant={provider === item ? "default" : "ghost"}
            size="sm"
            aria-pressed={provider === item}
            onClick={() => {
              setProvider(item);
              setModel(AI_PRESETS[item][0]?.id ?? "");
            }}
            className={cn(
              "h-8 rounded-sm border-transparent px-3 text-sm font-normal",
              provider !== item && "text-muted-foreground hover:bg-transparent",
            )}
          >
            {item === "deepseek" ? "DeepSeek" : "OpenRouter"}
          </Button>
        ))}
      </div>
      <div>
        <Label className="mb-1.5 block text-sm font-normal text-muted-foreground">Model</Label>
        <SelectMenu
          ariaLabel="Model"
          value={presets.some((item) => item.id === model) ? model : ""}
          onValueChange={(value) => {
            if (value) setModel(value);
          }}
          options={[
            ...presets.map((item) => ({ value: item.id, label: item.label })),
            { value: "", label: "Custom model ID" },
          ]}
        />
      </div>
      {deepseekDetail ? (
        <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-foreground">{deepseekDetail.version}</span>
            <a
              href="https://api-docs.deepseek.com/quick_start/pricing/"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-2 hover:text-foreground"
            >
              DeepSeek Pricing
            </a>
          </div>
          <p className="mt-1">
            Context {deepseekDetail.contextLength} · Max output {deepseekDetail.maxOutput} · {deepseekDetail.thinkingMode}
          </p>
          <p className="mt-1">
            Vision {deepseekDetail.vision ? "supported" : "not supported"} · JSON output, tool calls, Responses API, and Anthropic API supported
          </p>
          <p className="mono mt-2 text-[11px] text-foreground">
            Per 1M tokens (peak / off-peak): cache hit {deepseekDetail.pricing.cacheHit.peak} /{" "}
            {deepseekDetail.pricing.cacheHit.offPeak} · cache miss {deepseekDetail.pricing.cacheMiss.peak} /{" "}
            {deepseekDetail.pricing.cacheMiss.offPeak} · output {deepseekDetail.pricing.output.peak} /{" "}
            {deepseekDetail.pricing.output.offPeak}
          </p>
          <p className="mt-1 text-[11px]">
            Off-peak pricing is half of peak pricing. Peak hours: 01:00–04:00 and 06:00–10:00 UTC, Monday–Friday.
          </p>
        </div>
      ) : null}
      <Field label="Custom model ID" hint="Used when it doesn’t match a preset.">
        <TextInput value={model} onChange={(event) => setModel(event.target.value)} className="mono" />
      </Field>
      <Field label="API key" hint="Leave blank to keep the saved key.">
        <TextInput type="password" value={apiKey} onChange={(event) => setApiKey(event.target.value)} autoComplete="off" placeholder={query.data?.hasKey ? "Key saved" : ""} />
      </Field>
      <div className="flex gap-2">
        <Button>Save AI settings</Button>
        <Button type="button" variant="outline" onClick={() => void test()} disabled={testing}>
          {testing ? "Testing…" : "Test connection"}
        </Button>
      </div>
    </form>
  );
}

function BackupSection() {
  const stats = useQuery({ queryKey: ["backup-stats"], queryFn: api.backupStats });
  const [file, setFile] = useState<File | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const restore = async (): Promise<boolean> => {
    if (!file) return false;
    try {
      const result = await api.restore(file);
      toast.success(`Workspace restored. Safety copy: ${result.snapshotPath}`);
      window.location.assign("/login");
      return true;
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Restore failed.");
      return false;
    }
  };

  return (
    <section className="space-y-6">
      <div>
        <h2 className="text-lg font-medium">Backup</h2>
        <div
          className="mt-2 flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground"
          role="status"
          aria-busy={stats.isLoading}
        >
          <span>Database</span>
          {stats.data ? (
            <span className="mono">{formatBytes(stats.data.dbBytes)}</span>
          ) : (
            <Skeleton className="h-4 w-14" aria-hidden />
          )}
          <span aria-hidden>·</span>
          <span>Files</span>
          {stats.data ? (
            <span className="mono">{formatBytes(stats.data.uploadsBytes)}</span>
          ) : (
            <Skeleton className="h-4 w-14" aria-hidden />
          )}
          {stats.isLoading ? <span className="sr-only">Loading backup storage usage…</span> : null}
        </div>
        <Button
          type="button"
          className="mt-4"
          onClick={() => downloadFile("/api/backup/export").catch((error: unknown) => toast.error(error instanceof ApiError ? error.message : "Backup failed."))}
        >
          Download backup
        </Button>
      </div>
      <div>
        <h2 className="text-lg font-medium">Restore</h2>
        <p className="mt-1 text-sm text-muted-foreground">The current database and files are copied aside before they are replaced. You will sign in again.</p>
        <Input
          type="file"
          accept=".zip,application/zip"
          className="mt-3 block h-auto max-w-md py-1 text-sm"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
        <Button type="button" variant="outline" className="mt-3" disabled={!file} onClick={() => setConfirmOpen(true)}>
          Restore backup
        </Button>
      </div>
      <DestructiveConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Restore Backup"
        description="A safety copy of the current workspace is saved before it is replaced. You will sign in again."
        confirmWord="Restore"
        confirmLabel="Restore backup"
        busyLabel="Restoring…"
        details={
          file ? (
            <p className="font-medium">{file.name}</p>
          ) : null
        }
        onConfirm={restore}
      />
    </section>
  );
}
