import { useState } from "react";
import { Check, Eye, EyeOff, Loader2, Lock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** One project key: its name, why it is needed, and a field to paste or replace the value. */
export function SecretField({
  name,
  reason,
  requested,
  saved,
  busy,
  onSave,
  onRemove,
}: {
  name: string;
  reason?: string;
  requested: boolean;
  saved: boolean;
  busy: boolean;
  onSave: (value: string) => Promise<boolean>;
  onRemove?: () => void;
}) {
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);

  return (
    <div
      className={`rounded-xl border p-3.5 transition-colors ${
        saved
          ? "border-success/40 bg-success/5"
          : requested
            ? "border-primary/40 bg-brand-accent-soft"
            : "border-border bg-card"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <code className="min-w-0 truncate font-mono text-[13px] font-medium">{name}</code>
        {saved ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-medium text-success">
            <Check className="size-3" /> Saved
          </span>
        ) : (
          requested && (
            <span className="shrink-0 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-medium text-primary">
              Required
            </span>
          )
        )}
      </div>
      {reason && (
        <p dir="auto" className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {reason}
        </p>
      )}
      <form
        className="mt-2.5 flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const trimmed = value.trim();
          if (!trimmed) return;
          void onSave(trimmed).then((ok) => {
            if (ok) setValue("");
          });
        }}
      >
        <div className="relative min-w-0 flex-1">
          <Lock className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type={visible ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            aria-label={`Value for ${name}`}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder={saved ? "•••••••• (paste to replace)" : "Paste the key value"}
            className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-9 font-mono text-xs outline-none focus:border-primary"
          />
          <button
            type="button"
            aria-label={visible ? "Hide value" : "Show value"}
            onClick={() => setVisible((current) => !current)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
          >
            {visible ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
          </button>
        </div>
        <Button type="submit" size="sm" disabled={!value.trim() || busy}>
          {busy ? <Loader2 className="animate-spin" /> : saved ? "Replace" : "Save"}
        </Button>
        {saved && onRemove && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Remove ${name}`}
            disabled={busy}
            onClick={onRemove}
          >
            <Trash2 className="text-destructive" />
          </Button>
        )}
      </form>
    </div>
  );
}
