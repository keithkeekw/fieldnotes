import { AI_PRESETS, isOverdue, localISODate, type AiProvider, type ChatMessage, type EntryRecord } from "@fieldnotes/shared";
import { attachmentCorpus, getEmployee, listEntries, listTimelineNotes } from "./data.js";
import { getSetting, setSetting } from "./db.js";
import { HttpError } from "./http.js";
import { decryptString, encryptString } from "./secrets.js";
import { htmlToMarkdown } from "./text.js";

const CONTEXT_LIMIT = 80_000;

function isProvider(value: string): value is AiProvider {
  return value === "deepseek" || value === "openrouter";
}

export function readAiSettings(): { enabled: boolean; provider: AiProvider; model: string; hasKey: boolean } {
  const stored = getSetting("ai_provider", "deepseek");
  const provider: AiProvider = isProvider(stored) ? stored : "deepseek";
  const fallback = AI_PRESETS[provider][0]?.id ?? "deepseek-flash";
  let model = getSetting("ai_model", fallback) || fallback;
  if (provider === "deepseek" && (model === "deepseek-chat" || model === "deepseek-reasoner")) {
    model = fallback;
  }
  const enabled = getSetting("ai_enabled", "true") !== "false";
  return { enabled, provider, model, hasKey: Boolean(readApiKey()) };
}

function readApiKey(): string | null {
  const stored = getSetting("ai_api_key");
  if (!stored) return null;
  try {
    const key = decryptString(stored).trim();
    return key || null;
  } catch {
    return null;
  }
}

export function saveAiSettings(input: { provider: AiProvider; model: string; apiKey?: string; enabled?: boolean }): {
  enabled: boolean;
  provider: AiProvider;
  model: string;
  hasKey: boolean;
} {
  setSetting("ai_provider", input.provider);
  setSetting("ai_model", input.model.trim());
  if (input.enabled !== undefined) setSetting("ai_enabled", input.enabled ? "true" : "false");
  if (input.apiKey?.trim()) setSetting("ai_api_key", encryptString(input.apiKey.trim()));
  return readAiSettings();
}

function buildContext(employeeId: string): { text: string; hasRecords: boolean } {
  const employee = getEmployee(employeeId);
  const today = localISODate();
  const entries = listEntries(employeeId, {}).slice().reverse();
  const timelineNotes = listTimelineNotes(employeeId);
  const attachmentIds = entries.flatMap((entry) => [
    ...entry.attachments.map((file) => file.id),
    ...entry.followUps.flatMap((followUp) => followUp.attachments.map((file) => file.id)),
  ]);
  const texts = attachmentCorpus(attachmentIds);
  const lines = [
    `Name: ${employee.fullName}`,
    employee.employeeCode ? `Employee ID: ${employee.employeeCode}` : "",
    employee.roleTitle ? `Role: ${employee.roleTitle}` : "",
    employee.departmentOrTier ? `Team: ${employee.departmentOrTier}` : "",
    employee.email ? `Email: ${employee.email}` : "",
    employee.joinDate ? `Join date: ${employee.joinDate}` : "",
    `Today's date: ${today}`,
  ].filter(Boolean);

  const writeEntry = (entry: EntryRecord) => {
    lines.push("", "---", `Date: ${entry.entryDate}`, `Entry type: ${entry.entryTypeName}`, `Sentiment: ${entry.sentiment}`);
    if (entry.title) lines.push(`Title: ${entry.title}`);
    lines.push(entry.contentMarkdown || "(no written note)");
    for (const link of entry.links) lines.push(`Link: ${link.label ?? link.url} <${link.url}>`);
    for (const file of entry.attachments) {
      lines.push(`Attachment filename: ${file.originalName}`);
      const text = texts.get(file.id);
      if (text) lines.push(text);
    }
    if (entry.followUps.length > 0) lines.push("Follow-ups:");
    for (const followUp of entry.followUps) {
      const overdue = followUp.status !== "Solved" && isOverdue(followUp.dueDate, today);
      lines.push(
        `Follow-up: ${followUp.title} | status ${followUp.status} | due ${followUp.dueDate ?? "none"} | overdue: ${overdue ? "yes" : "no"}`,
      );
      const notes = followUp.notes ? htmlToMarkdown(followUp.notes) : "";
      lines.push(`Follow-up notes: ${notes || "(none)"}`);
      for (const link of followUp.links) lines.push(`Follow-up link: ${link.label ?? link.url} <${link.url}>`);
      for (const file of followUp.attachments) {
        lines.push(`Follow-up attachment filename: ${file.originalName}`);
        const text = texts.get(file.id);
        if (text) lines.push(text);
      }
    }
  };

  for (const entry of entries) writeEntry(entry);
  if (timelineNotes.length > 0) {
    lines.push("", "---", "Timeline notes:");
    for (const item of timelineNotes) lines.push(`- ${item.noteDate}: ${item.note}`);
  }
  let text = lines.join("\n");
  if (text.length > CONTEXT_LIMIT) {
    text = `${text.slice(0, CONTEXT_LIMIT)}\n\n[Context truncated to fit the model window.]`;
  }
  return { text, hasRecords: entries.length > 0 };
}

function endpoint(provider: AiProvider): string {
  return provider === "openrouter"
    ? "https://openrouter.ai/api/v1/chat/completions"
    : "https://api.deepseek.com/chat/completions";
}

function replyText(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === "string") return part;
        if (part && typeof part === "object" && "text" in part && typeof part.text === "string") return part.text;
        return "";
      })
      .join("")
      .trim();
  }
  return "";
}

interface CompletionResult {
  reply: string;
  reasoning: string;
}

async function complete(messages: Array<{ role: string; content: string }>, model: string, provider: AiProvider, key: string): Promise<CompletionResult> {
  const response = await fetch(endpoint(provider), {
    method: "POST",
    signal: AbortSignal.timeout(60_000),
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(provider === "openrouter"
        ? { "HTTP-Referer": "http://localhost:4173", "X-Title": "FieldNotes" }
        : {}),
    },
    body: JSON.stringify({ model, messages, temperature: 0.2 }),
  });
  const raw = await response.text();
  if (!response.ok) {
    let message = `${provider === "openrouter" ? "OpenRouter" : "DeepSeek"} rejected the request.`;
    try {
      const body = JSON.parse(raw) as { error?: { message?: string }; message?: string };
      message = body.error?.message ?? body.message ?? message;
    } catch {
      /* keep the default */
    }
    throw new HttpError(502, message.slice(0, 300));
  }
  let parsed: {
    choices?: Array<{ message?: { content?: unknown; reasoning_content?: unknown; reasoning?: unknown } }>;
  };
  try {
    parsed = JSON.parse(raw) as {
      choices?: Array<{ message?: { content?: unknown; reasoning_content?: unknown; reasoning?: unknown } }>;
    };
  } catch {
    throw new HttpError(502, "The model returned a response that could not be read.");
  }
  const message = parsed.choices?.[0]?.message;
  const reply = replyText(message?.content);
  if (!reply) throw new HttpError(502, "The model returned an empty reply.");
  const reasoning = replyText(message?.reasoning_content || message?.reasoning);
  return { reply, reasoning };
}

export async function testAiConnection(): Promise<{ ok: true; reply: string }> {
  const settings = readAiSettings();
  const key = readApiKey();
  if (!key) throw new HttpError(400, "Add an API key before testing the connection.");
  const result = await complete(
    [{ role: "user", content: "Reply with the single word ok." }],
    settings.model,
    settings.provider,
    key,
  );
  return { ok: true, reply: result.reply };
}

export async function chatWithEmployee(
  employeeId: string,
  messages: ChatMessage[],
): Promise<{ reply: string; provider: AiProvider; model: string; reasoning?: string; durationMs?: number }> {
  const settings = readAiSettings();
  if (!settings.enabled) throw new HttpError(403, "AI is turned off in Settings.");
  const context = buildContext(employeeId);
  if (!context.hasRecords) {
    return {
      reply: "There are no notes on this employee yet.",
      provider: settings.provider,
      model: settings.model,
    };
  }
  const key = readApiKey();
  if (!key) throw new HttpError(400, "Add an API key in Settings before asking questions.");
  const system = [
    "You are the FieldNotes assistant for a single employee record.",
    "Answer only from the records below. If they do not contain the answer, say you cannot find it in this employee's notes.",
    "When you use a record, cite its date, entry type, and the attachment filename when a file is involved.",
    "Always read and use each entry's follow-up information: title, status, due date, overdue flag, follow-up notes, links, and attachments.",
    "Use Today's date from the record to confirm overdue status: an open follow-up (Backlog, Pending, or On-Going) is overdue when its due date is before today. Solved follow-ups are never overdue.",
    "Follow-up notes and attachment text are part of the employee record even when they are hidden from the entry feed.",
    "Do not discuss any other employee. Do not invent reviews, scores, tickets, or follow-ups.",
    "",
    context.text,
  ].join("\n");
  const startedAt = Date.now();
  const result = await complete(
    [{ role: "system", content: system }, ...messages.map((message) => ({ role: message.role, content: message.content }))],
    settings.model,
    settings.provider,
    key,
  );
  return {
    reply: result.reply,
    provider: settings.provider,
    model: settings.model,
    reasoning: result.reasoning || undefined,
    durationMs: Date.now() - startedAt,
  };
}
