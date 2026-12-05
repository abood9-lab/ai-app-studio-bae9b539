import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";

export type DmConversation = Database["public"]["Functions"]["list_dm_conversations"]["Returns"][number];
export type DmMessage = Database["public"]["Tables"]["dm_messages"]["Row"];

export const DM_MAX_LENGTH = 4000;

/** Returns the cleaned message text, or null when it cannot be sent. */
export function cleanMessageBody(body: string): string | null {
  const trimmed = body.trim();
  if (!trimmed || trimmed.length > DM_MAX_LENGTH) return null;
  return trimmed;
}

export const dmKeys = {
  conversations: (userId: string | undefined) => ["dm", "conversations", userId ?? "anon"] as const,
  thread: (conversationId: string) => ["dm", "thread", conversationId] as const,
};

export async function fetchConversations(): Promise<DmConversation[]> {
  const { data, error } = await supabase.rpc("list_dm_conversations");
  if (error) throw new Error("Could not load your conversations");
  return data ?? [];
}

export async function fetchThread(conversationId: string): Promise<DmMessage[]> {
  const { data, error } = await supabase
    .from("dm_messages")
    .select("*")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: true })
    .limit(500);
  if (error) throw new Error("Could not load messages");
  return data ?? [];
}

export async function startConversation(otherUserId: string): Promise<string> {
  const { data, error } = await supabase.rpc("start_dm_conversation", { p_other: otherUserId });
  if (error || !data) throw new Error("Could not open this conversation");
  return data;
}

export async function sendMessage(input: { conversationId: string; senderId: string; recipientId: string; body: string }) {
  const body = cleanMessageBody(input.body);
  if (!body) throw new Error("Message is empty or too long");
  const { data, error } = await supabase
    .from("dm_messages")
    .insert({ conversation_id: input.conversationId, sender_id: input.senderId, recipient_id: input.recipientId, body })
    .select("*")
    .single();
  if (error) throw new Error("Message could not be sent");
  return data;
}

export async function markThreadRead(conversationId: string, userId: string) {
  await supabase
    .from("dm_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .eq("recipient_id", userId)
    .is("read_at", null);
}

export function sameDay(a: string, b: string) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

export function dayLabel(value: string, now = new Date()) {
  const date = new Date(value);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === now.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  return new Intl.DateTimeFormat("en", { weekday: "long", month: "short", day: "numeric" }).format(date);
}

export function shortTime(value: string, now = new Date()) {
  const date = new Date(value);
  if (date.toDateString() === now.toDateString())
    return new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(date);
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}
