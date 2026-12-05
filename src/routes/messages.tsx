import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, CheckCheck, Inbox, Loader2, Lock, MessageSquarePlus, Search, SendHorizontal, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useConversations } from "@/hooks/use-unread-messages";
import { CommunityHeader } from "@/components/community/CommunityHeader";
import { UserAvatar } from "@/components/community/UserAvatar";
import { Button } from "@/components/ui/button";
import {
  cleanMessageBody, dayLabel, DM_MAX_LENGTH, dmKeys, fetchThread, markThreadRead, sameDay, sendMessage, shortTime,
  type DmConversation, type DmMessage,
} from "@/lib/messages";

export const Route = createFileRoute("/messages")({
  validateSearch: (search: Record<string, unknown>): { c?: string } =>
    typeof search["c"] === "string" && /^[0-9a-f-]{36}$/i.test(search["c"]) ? { c: search["c"] } : {},
  head: () => ({
    meta: [
      { title: "Messages — Whiterchat" },
      { name: "description", content: "Private conversations with builders in the Whiterchat community." },
      { property: "og:title", content: "Messages — Whiterchat" },
      { property: "og:description", content: "Private conversations with builders in the Whiterchat community." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MessagesPage,
});

function MessagesPage() {
  const { user, loading } = useAuth();
  const { c: activeId } = Route.useSearch();

  if (loading) {
    return (
      <Shell>
        <div className="flex flex-1 items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>
      </Shell>
    );
  }

  if (!user) {
    return (
      <Shell>
        <div className="mx-auto flex max-w-md flex-1 flex-col items-center justify-center px-6 text-center">
          <span className="flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Lock className="size-7" /></span>
          <h1 className="mt-6 text-2xl font-bold tracking-tight">Your messages are private</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">Sign in to chat one-on-one with other builders.</p>
          <Button asChild className="mt-6 rounded-xl"><Link to="/auth" search={{ mode: "signin" }}>Sign in</Link></Button>
        </div>
      </Shell>
    );
  }

  return <Inboxes userId={user.id} activeId={activeId} />;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <CommunityHeader />
      <main className="flex min-h-0 flex-1">{children}</main>
    </div>
  );
}

function Inboxes({ userId, activeId }: { userId: string; activeId: string | undefined }) {
  const { data: conversations = [], isLoading } = useConversations(userId);
  const [filter, setFilter] = useState("");
  const active = conversations.find((c) => c.id === activeId) ?? null;

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => `${c.other_display_name} ${c.other_username}`.toLowerCase().includes(q));
  }, [conversations, filter]);

  return (
    <Shell>
      <div className="mx-auto flex min-h-0 w-full max-w-6xl flex-1 sm:px-5 sm:py-5">
        <div className="flex min-h-0 flex-1 overflow-hidden border-border bg-card sm:rounded-3xl sm:border sm:shadow-elevated">
          <aside className={`${activeId ? "hidden md:flex" : "flex"} min-h-0 w-full flex-col border-border md:w-80 md:border-r`}>
            <div className="border-b border-border p-4">
              <div className="flex items-center justify-between">
                <h1 className="text-lg font-bold tracking-tight">Messages</h1>
                <Link to="/explore" search={{ q: "" }} aria-label="New message" className="flex size-9 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"><MessageSquarePlus className="size-5" /></Link>
              </div>
              <label className="mt-3 flex h-10 items-center gap-2 rounded-xl bg-secondary px-3 text-sm">
                <Search className="size-4 shrink-0 text-muted-foreground" />
                <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search conversations" aria-label="Search conversations" className="min-w-0 flex-1 bg-transparent outline-hidden placeholder:text-muted-foreground" />
              </label>
            </div>
            <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-2">
              {isLoading ? (
                <div className="space-y-2 p-2">{[0, 1, 2].map((i) => <div key={i} className="h-16 animate-pulse rounded-2xl bg-secondary" />)}</div>
              ) : visible.length === 0 ? (
                <div className="px-5 py-14 text-center">
                  <Inbox className="mx-auto size-8 text-muted-foreground" />
                  <p className="mt-3 text-sm font-medium">{filter ? "No matches" : "No conversations yet"}</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Open a builder's profile and press Message to start chatting.</p>
                  {!filter && <Button asChild size="sm" className="mt-4 rounded-xl"><Link to="/explore" search={{ q: "" }}><Users />Find builders</Link></Button>}
                </div>
              ) : (
                visible.map((c) => <ConversationRow key={c.id} conversation={c} userId={userId} active={c.id === activeId} />)
              )}
            </div>
          </aside>

          <section className={`${activeId ? "flex" : "hidden md:flex"} min-h-0 min-w-0 flex-1 flex-col`}>
            {active ? (
              <Thread key={active.id} conversation={active} userId={userId} />
            ) : activeId && isLoading ? (
              <div className="flex flex-1 items-center justify-center"><Loader2 className="size-6 animate-spin text-primary" /></div>
            ) : (
              <div className="app-backdrop relative flex flex-1 flex-col items-center justify-center overflow-hidden px-6 text-center">
                <div aria-hidden className="hero-aurora pointer-events-none absolute inset-0 opacity-60" />
                <span className="relative flex size-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"><SendHorizontal className="size-7" /></span>
                <h2 className="relative mt-5 text-xl font-semibold tracking-tight">{activeId ? "Conversation not found" : "Pick a conversation"}</h2>
                <p className="relative mt-2 max-w-xs text-sm leading-6 text-muted-foreground">Messages are private between you and the other builder, and arrive instantly.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </Shell>
  );
}

function ConversationRow({ conversation: c, userId, active }: { conversation: DmConversation; userId: string; active: boolean }) {
  const name = c.other_display_name || c.other_username;
  const unread = Number(c.unread_count);
  const preview = c.last_body ? `${c.last_sender_id === userId ? "You: " : ""}${c.last_body}` : "Say hello 👋";
  return (
    <Link
      to="/messages"
      search={{ c: c.id }}
      className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl p-2.5 transition-colors ${active ? "bg-primary/10" : "hover:bg-secondary"}`}
    >
      <UserAvatar name={name} photoUrl={c.other_photo_url} className="size-11 rounded-full text-sm" />
      <span className="min-w-0">
        <span dir="auto" className={`block truncate text-sm ${unread ? "font-semibold" : "font-medium"}`}>{name}</span>
        <span dir="auto" className={`block truncate text-xs ${unread ? "text-foreground" : "text-muted-foreground"}`}>{preview}</span>
      </span>
      <span className="flex flex-col items-end gap-1">
        <span className="text-[10px] text-muted-foreground">{shortTime(c.last_message_at)}</span>
        {unread > 0 && <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-[10px] font-bold text-primary-foreground">{unread > 99 ? "99+" : unread}</span>}
      </span>
    </Link>
  );
}

function Thread({ conversation, userId }: { conversation: DmConversation; userId: string }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [draft, setDraft] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const name = conversation.other_display_name || conversation.other_username;
  const threadKey = dmKeys.thread(conversation.id);

  const { data: messages = [], isLoading } = useQuery({ queryKey: threadKey, queryFn: () => fetchThread(conversation.id) });

  // Live updates for this conversation (my own sends and the other person's read receipts).
  useEffect(() => {
    const channel = supabase
      .channel(`dm-thread-${conversation.id}-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "dm_messages", filter: `conversation_id=eq.${conversation.id}` }, () => {
        void queryClient.invalidateQueries({ queryKey: threadKey });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversation.id, queryClient]);

  const hasUnread = messages.some((m) => m.recipient_id === userId && !m.read_at);
  useEffect(() => {
    if (!hasUnread) return;
    void markThreadRead(conversation.id, userId).then(() =>
      queryClient.invalidateQueries({ queryKey: dmKeys.conversations(userId) }),
    );
  }, [hasUnread, conversation.id, userId, queryClient]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = useMutation({
    mutationFn: (body: string) => sendMessage({ conversationId: conversation.id, senderId: userId, recipientId: conversation.other_id, body }),
    onMutate: async (body) => {
      await queryClient.cancelQueries({ queryKey: threadKey });
      const optimistic: DmMessage = {
        id: `pending-${Date.now()}`, conversation_id: conversation.id, sender_id: userId, recipient_id: conversation.other_id,
        body: body.trim(), created_at: new Date().toISOString(), read_at: null,
      };
      queryClient.setQueryData<DmMessage[]>(threadKey, (old = []) => [...old, optimistic]);
      setDraft("");
      return { body };
    },
    onError: (error, _body, ctx) => {
      toast.error(error instanceof Error ? error.message : "Message could not be sent");
      if (ctx) setDraft(ctx.body);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: threadKey });
      void queryClient.invalidateQueries({ queryKey: dmKeys.conversations(userId) });
    },
  });

  const submit = () => {
    const body = cleanMessageBody(draft);
    if (!body || send.isPending) return;
    send.mutate(body);
    textareaRef.current?.focus();
  };

  return (
    <>
      <header className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-3 border-b border-border px-3 py-3 sm:px-5">
        <button type="button" onClick={() => void navigate({ to: "/messages", search: {} })} aria-label="Back to conversations" className="flex size-9 items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary md:hidden"><ArrowLeft className="size-5" /></button>
        <UserAvatar name={name} photoUrl={conversation.other_photo_url} className="size-10 rounded-full text-sm" />
        <Link to="/u/$username" params={{ username: conversation.other_username }} className="min-w-0 hover:opacity-80">
          <span dir="auto" className="block truncate text-sm font-semibold">{name}</span>
          <span className="block truncate text-xs text-muted-foreground">@{conversation.other_username}{conversation.other_job_title ? ` · ${conversation.other_job_title}` : ""}</span>
        </Link>
      </header>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto bg-background/40 px-3 py-5 sm:px-6">
        {isLoading ? (
          <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-primary" /></div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center py-14 text-center">
            <UserAvatar name={name} photoUrl={conversation.other_photo_url} className="size-20 rounded-3xl text-2xl" />
            <p dir="auto" className="mt-4 font-semibold">{name}</p>
            <p className="mt-1 text-xs text-muted-foreground">Start the conversation — say hi and share what you're building.</p>
          </div>
        ) : (
          <ol className="mx-auto flex max-w-2xl flex-col gap-1">
            {messages.map((m, i) => {
              const prev = messages[i - 1];
              const next = messages[i + 1];
              const mine = m.sender_id === userId;
              const newDay = !prev || !sameDay(prev.created_at, m.created_at);
              const groupedWithNext = next && next.sender_id === m.sender_id && sameDay(next.created_at, m.created_at);
              const pending = m.id.startsWith("pending-");
              return (
                <li key={m.id} className="flex flex-col">
                  {newDay && <span className="mx-auto my-4 rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-muted-foreground">{dayLabel(m.created_at)}</span>}
                  <div className={`flex ${mine ? "justify-end" : "justify-start"} ${groupedWithNext ? "" : "mb-2"}`}>
                    <div className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm leading-6 shadow-xs ${mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md border border-border bg-card"} ${pending ? "opacity-70" : ""}`}>
                      <p dir="auto" className="whitespace-pre-wrap break-words">{m.body}</p>
                      <span className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-primary-foreground/70" : "text-muted-foreground"}`}>
                        {new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(m.created_at))}
                        {mine && (pending ? <Loader2 className="size-3 animate-spin" /> : m.read_at ? <CheckCheck className="size-3.5" aria-label="Read" /> : <Check className="size-3.5" aria-label="Sent" />)}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="border-t border-border p-3 sm:p-4">
        <div className="prompt-shell mx-auto flex max-w-2xl items-end gap-2 rounded-2xl p-2 pl-4">
          <textarea
            ref={textareaRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value.slice(0, DM_MAX_LENGTH))}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            rows={1}
            dir="auto"
            placeholder={`Message ${name}…`}
            aria-label="Write a message"
            className="max-h-36 min-h-10 flex-1 resize-none bg-transparent py-2 text-sm outline-hidden placeholder:text-muted-foreground/70 [field-sizing:content]"
          />
          <Button type="submit" size="icon" aria-label="Send" disabled={!cleanMessageBody(draft)} className="send-orb size-10 shrink-0 rounded-xl text-primary-foreground"><SendHorizontal /></Button>
        </div>
      </form>
    </>
  );
}
