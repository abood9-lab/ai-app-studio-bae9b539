import { useEffect, useRef, useState } from "react";
import { FileImage, Film, Loader2, Plus, Send, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { validateCommunityUpload } from "@/lib/community";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/community/UserAvatar";

interface CommunityComposerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultKind: "post" | "reel";
  onPublished: (kind: "post" | "reel") => void;
}

export function CommunityComposer({ open, onOpenChange, defaultKind, onPublished }: CommunityComposerProps) {
  const { user, profile } = useAuth();
  const [kind, setKind] = useState<"post" | "reel">(defaultKind);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setKind(defaultKind);
      setError(null);
    }
  }, [defaultKind, open]);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const chooseFile = (next: File | null) => {
    setFile(next);
    setPreview(next ? URL.createObjectURL(next) : null);
    setError(null);
  };

  const reset = () => {
    setBody("");
    setFile(null);
    setPreview(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const publish = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) {
      setError("Sign in to publish to the community.");
      return;
    }
    const validation = validateCommunityUpload(kind, body, file);
    if (validation) {
      setError(validation);
      return;
    }

    setPublishing(true);
    setError(null);
    let uploadedPath: string | null = null;
    try {
      if (file) {
        const extension = file.name.match(/\.[a-zA-Z0-9]{1,5}$/)?.[0]?.toLowerCase() ?? "";
        uploadedPath = `${user.id}/${crypto.randomUUID()}${extension}`;
        const { error: uploadError } = await supabase.storage
          .from("community-media")
          .upload(uploadedPath, file, { contentType: file.type, upsert: false });
        if (uploadError) throw uploadError;
      }

      const { error: insertError } = await supabase.from("community_posts").insert({
        author_id: user.id,
        kind,
        body: body.trim(),
        media_path: uploadedPath,
        media_type: file?.type ?? null,
      });
      if (insertError) throw insertError;

      toast.success(kind === "reel" ? "Your reel is live" : "Your post is live");
      reset();
      onOpenChange(false);
      onPublished(kind);
    } catch (caught) {
      if (uploadedPath) await supabase.storage.from("community-media").remove([uploadedPath]);
      setError(caught instanceof Error ? caught.message : "Could not publish. Please try again.");
    } finally {
      setPublishing(false);
    }
  };

  const displayName = profile?.display_name || profile?.username || user?.email?.split("@")[0] || "Builder";

  return (
    <Dialog open={open} onOpenChange={(next) => !publishing && onOpenChange(next)}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-3xl border-border bg-card p-0 sm:max-w-xl">
        <DialogHeader className="border-b border-border px-6 py-5 text-left">
          <DialogTitle className="text-xl">Share with the community</DialogTitle>
          <DialogDescription>Publish an update, show your work, or upload a vertical video.</DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void publish(event)} className="px-6 pb-6">
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-secondary p-1" role="tablist" aria-label="Publication type">
            <button
              type="button"
              role="tab"
              aria-selected={kind === "post"}
              onClick={() => { setKind("post"); chooseFile(null); }}
              className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors ${kind === "post" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              <FileImage className="size-4" /> Post
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={kind === "reel"}
              onClick={() => { setKind("reel"); chooseFile(null); }}
              className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors ${kind === "reel" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              <Film className="size-4" /> Reel
            </button>
          </div>

          <div className="mt-5 flex items-center gap-3">
            <UserAvatar name={displayName} photoUrl={profile?.photo_url ?? ""} className="size-11 rounded-full text-sm" />
            <div><p dir="auto" className="text-sm font-semibold">{displayName}</p><p className="text-xs text-muted-foreground">Public community</p></div>
          </div>

          <textarea
            aria-label={kind === "reel" ? "Reel caption" : "Post text"}
            dir="auto"
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={2200}
            rows={4}
            placeholder={kind === "reel" ? "Add a caption to your reel…" : "What are you building? Share an update…"}
            className="mt-4 w-full resize-none rounded-2xl border border-transparent bg-secondary/60 p-4 text-sm leading-6 outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/40 focus:bg-background"
          />
          <div className="mt-1 text-right text-[11px] text-muted-foreground">{body.length}/2200</div>

          {preview && file ? (
            <div className="relative mt-3 overflow-hidden rounded-2xl border border-border bg-terminal">
              {kind === "reel" ? (
                <video src={preview} controls playsInline className="mx-auto max-h-80 w-full object-contain" />
              ) : (
                <img src={preview} alt="Upload preview" className="max-h-80 w-full object-contain" />
              )}
              <button
                type="button"
                aria-label="Remove selected file"
                onClick={() => chooseFile(null)}
                className="absolute right-3 top-3 inline-flex size-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm hover:bg-background"
              ><X className="size-4" /></button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="mt-3 flex w-full flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-secondary/35 px-5 py-8 text-center transition-colors hover:border-primary/50 hover:bg-primary/5"
            >
              <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">{kind === "reel" ? <Film className="size-5" /> : <Plus className="size-5" />}</span>
              <span className="mt-3 text-sm font-medium">{kind === "reel" ? "Choose a video" : "Add an image"}<span className="font-normal text-muted-foreground">{kind === "post" ? " (optional)" : ""}</span></span>
              <span className="mt-1 text-xs text-muted-foreground">{kind === "reel" ? "MP4, WebM or MOV · up to 50 MB" : "PNG, JPG, WebP or GIF · up to 10 MB"}</span>
            </button>
          )}
          <input
            ref={inputRef}
            type="file"
            aria-label={kind === "reel" ? "Reel video file" : "Post image file"}
            accept={kind === "reel" ? "video/*" : "image/*"}
            className="hidden"
            onChange={(event) => chooseFile(event.target.files?.[0] ?? null)}
          />

          {error && <p role="alert" className="mt-4 rounded-xl bg-destructive/10 px-3 py-2.5 text-sm text-destructive">{error}</p>}

          <div className="mt-5 flex items-center justify-between gap-3">
            <p className="text-[11px] text-muted-foreground">Everyone can view. Only you can delete it.</p>
            <Button type="submit" disabled={publishing} className="rounded-xl px-5">
              {publishing ? <Loader2 className="animate-spin" /> : <Send />}
              {publishing ? "Publishing…" : kind === "reel" ? "Publish reel" : "Publish post"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
