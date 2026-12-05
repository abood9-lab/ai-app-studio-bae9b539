import { useEffect, useState } from "react";
import { ImageOff, Loader2, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import type { ChatAttachment } from "@/lib/chat-features";
export function ChatImages({ attachments, onRemove }: { attachments: ChatAttachment[]; onRemove?: ((path: string) => void) | undefined }) {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState<string[]>([]);
  const [selected, setSelected] = useState<ChatAttachment | null>(null);
  useEffect(() => {
    let cancelled = false;
    setUrls({}); setFailed([]);
    const refresh = async () => { const { data, error } = await supabase.storage.from("chat-images").createSignedUrls(attachments.map((image) => image.path), 3600); if (cancelled) return; if (error) { setFailed(attachments.map((image) => image.path)); return; } const next: Record<string, string> = {}; const failures: string[] = []; for (const image of data ?? []) { if (image.path && image.signedUrl) next[image.path] = image.signedUrl; else if (image.path) failures.push(image.path); } setUrls(next); setFailed(failures); };
    void refresh(); const timer = window.setInterval(() => void refresh(), 50 * 60 * 1000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [attachments]);
  return <><div className="flex flex-wrap gap-2">{attachments.map((image) => <div key={image.path} className="relative size-20 overflow-hidden rounded-lg border border-border bg-secondary">
    <Button variant="ghost" className="size-full p-0" aria-label={`View ${image.name}`} disabled={!urls[image.path]} onClick={() => setSelected(image)}>{urls[image.path] ? <img src={urls[image.path]} alt={image.name} className="size-full object-cover" /> : failed.includes(image.path) ? <ImageOff className="size-5 text-muted-foreground" /> : <Loader2 className="size-4 animate-spin" />}</Button>
    {onRemove && <Button variant="secondary" size="icon" className="absolute right-0.5 top-0.5 size-5" aria-label={`Remove ${image.name}`} onClick={() => onRemove(image.path)}><X className="size-3" /></Button>}
  </div>)}</div><Dialog open={selected !== null} onOpenChange={(open) => { if (!open) setSelected(null); }}><DialogContent className="max-w-3xl"><DialogTitle className="truncate pr-6 text-sm">{selected?.name}</DialogTitle>{selected && urls[selected.path] && <img src={urls[selected.path]} alt={selected.name} className="max-h-[75dvh] w-full object-contain" />}</DialogContent></Dialog></>;
}
