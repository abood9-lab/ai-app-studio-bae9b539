import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { Loader2, MessageSquare } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { startConversation } from "@/lib/messages";

export function StartMessageButton({ userId, className, size = "default", label = "Message" }: { userId: string; className?: string; size?: "default" | "sm" | "lg"; label?: string }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pending, setPending] = useState(false);
  if (user?.id === userId) return null;

  const open = async (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (!user) {
      void navigate({ to: "/auth", search: { mode: "signin" } });
      return;
    }
    setPending(true);
    try {
      const id = await startConversation(userId);
      void navigate({ to: "/messages", search: { c: id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open this conversation");
    } finally {
      setPending(false);
    }
  };

  return (
    <Button type="button" size={size} variant="outline" onClick={open} disabled={pending} className={className}>
      {pending ? <Loader2 className="animate-spin" /> : <MessageSquare />}
      {label}
    </Button>
  );
}
