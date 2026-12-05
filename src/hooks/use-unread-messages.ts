import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { dmKeys, fetchConversations } from "@/lib/messages";

/** Conversations for the signed-in user, kept live as new messages arrive. */
export function useConversations(userId: string | undefined) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: dmKeys.conversations(userId),
    queryFn: fetchConversations,
    enabled: Boolean(userId),
    staleTime: 10_000,
  });

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`dm-inbox-${userId}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "dm_messages", filter: `recipient_id=eq.${userId}` },
        (payload) => {
          void queryClient.invalidateQueries({ queryKey: dmKeys.conversations(userId) });
          const conversationId = (payload.new as { conversation_id?: string }).conversation_id;
          if (conversationId) void queryClient.invalidateQueries({ queryKey: dmKeys.thread(conversationId) });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient, userId]);

  return query;
}

export function useUnreadCount(userId: string | undefined) {
  const { data } = useConversations(userId);
  return (data ?? []).reduce((sum, c) => sum + Number(c.unread_count), 0);
}
