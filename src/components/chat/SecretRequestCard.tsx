import { KeyRound, ShieldCheck } from "lucide-react";
import { SecretField } from "@/components/secrets/SecretField";
import { useProjectSecrets } from "@/components/secrets/useProjectSecrets";
import type { SecretRequest } from "@/lib/workspace-protocol";

/** Shown inside the conversation when the AI needs private keys, so they can be pasted without leaving the chat. */
export function SecretRequestCard({
  requests,
  saved,
  ensureProject,
  onKeysChanged,
  onManage,
}: {
  requests: SecretRequest[];
  saved: string[];
  ensureProject: () => Promise<string>;
  onKeysChanged: (names: string[]) => void;
  onManage: () => void;
}) {
  const { busy, save } = useProjectSecrets(ensureProject, onKeysChanged);
  const missing = requests.filter((request) => !saved.includes(request.name)).length;

  return (
    <section
      aria-label="API keys needed"
      className="space-y-3 rounded-2xl border border-primary/30 bg-card p-4"
    >
      <header className="flex items-center gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-accent-soft text-primary">
          <KeyRound className="size-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">
            {missing ? `${missing} API key${missing === 1 ? "" : "s"} needed` : "API keys saved"}
          </h3>
          <p className="text-xs text-muted-foreground">
            {missing
              ? "Paste each key here to continue. The AI never sees the values."
              : "Everything this project asked for is saved."}
          </p>
        </div>
      </header>
      <div className="space-y-2.5">
        {requests.map((request) => (
          <SecretField
            key={request.name}
            name={request.name}
            reason={request.reason}
            requested
            saved={saved.includes(request.name)}
            busy={busy === request.name}
            onSave={(value) => save(request.name, value)}
          />
        ))}
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-3.5 text-success" /> Encrypted · server-side only
        </span>
        <button type="button" className="font-medium text-primary hover:underline" onClick={onManage}>
          Manage all keys
        </button>
      </footer>
    </section>
  );
}
