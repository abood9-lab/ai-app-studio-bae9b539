import { z } from "zod";

export const IMAGE_LIMIT = 4;
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const attachmentSchema = z.object({
  path: z.string().max(300),
  name: z.string().max(200),
});
export type ChatAttachment = z.infer<typeof attachmentSchema>;
export interface WebSource { url: string; title: string }
export interface SearchActivity { status: "searching" | "completed"; queries: string[] }
export type ChatStreamEvent =
  | { type: "text"; text: string }
  | { type: "search"; activity: SearchActivity }
  | { type: "sources"; sources: WebSource[] }
  | { type: "error"; message: string };

export function safeWebSource(url: string, title = ""): WebSource | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    return { url: parsed.href, title: title || parsed.hostname };
  } catch { return null; }
}

export function ownsImagePath(path: string, userId: string): boolean {
  return path.startsWith(`${userId}/`) && !path.includes("..") && !path.includes("\\") && path.split("/").length === 2;
}

export function imageError(file: { type: string; size: number }): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Choose a PNG, JPEG, WebP or GIF image.";
  if (file.size > IMAGE_MAX_BYTES) return "Images must be 5 MB or smaller.";
  return null;
}

/** NDJSON lines can span arbitrary network chunks. */
export function chatStreamDecoder(onEvent: (event: ChatStreamEvent) => void) {
  let pending = "";
  return (chunk: string, final = false) => {
    pending += chunk;
    const lines = pending.split("\n");
    pending = lines.pop() ?? "";
    if (final && pending) { lines.push(pending); pending = ""; }
    for (const line of lines) if (line.trim()) onEvent(JSON.parse(line) as ChatStreamEvent);
  };
}
export const HISTORY_GROUPS = ["Today", "Previous 7 days", "Older"] as const;
export function historyGroup(updatedAt: string, now: Date): (typeof HISTORY_GROUPS)[number] {
  const start = new Date(now); start.setHours(0, 0, 0, 0);
  const previous = new Date(start); previous.setDate(previous.getDate() - 7);
  const timestamp = new Date(updatedAt).getTime();
  return timestamp >= start.getTime() ? "Today" : timestamp >= previous.getTime() ? "Previous 7 days" : "Older";
}
/** Preserve images even when adjacent user turns are combined. */
export function toApiMessages(history: Array<{ role: "user" | "assistant"; content: string; attachments?: ChatAttachment[] }>) {
  const merged: Array<{ role: "user" | "assistant"; content: string; attachments?: ChatAttachment[] }> = [];
  for (const message of history) {
    if (!message.content.trim() && !message.attachments?.length) continue;
    const content = message.content.trim() ? message.content.slice(0, 60000) : "Please inspect the attached images.";
    const last = merged.at(-1);
    if (last?.role === message.role && (last.attachments?.length ?? 0) + (message.attachments?.length ?? 0) <= IMAGE_LIMIT) {
      last.content = `${last.content}\n\n${content}`.slice(0, 60000);
      if (message.attachments?.length) last.attachments = [...(last.attachments ?? []), ...message.attachments];
    } else merged.push({ role: message.role, content, ...(message.attachments?.length ? { attachments: message.attachments } : {}) });
  }
  return merged.slice(-60);
}
