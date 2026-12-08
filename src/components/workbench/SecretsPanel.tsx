import { useState } from "react";
import { KeyRound, Plus, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { confirmDialog } from "@/components/AppDialogs";
import { Button } from "@/components/ui/button";
import { SecretField } from "@/components/secrets/SecretField";
import { useProjectSecrets } from "@/components/secrets/useProjectSecrets";
import type { SecretRequest } from "@/lib/workspace-protocol";

const NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,127}$/;

/** Workbench tab that lists the project's keys and the ones the AI is still waiting for. */
export function SecretsPanel({
  saved,
  requests,
  ensureProject,
  onKeysChanged,
}: {
  saved: string[];
  requests: SecretRequest[];
  ensureProject: () => Promise<string>;
  onKeysChanged: (names: string[]) => void;
}) {
  const { busy, save, remove } = useProjectSecrets(ensureProject, onKeysChanged);
  const [customName, setCustomName] = useState("");
  const [extra, setExtra] = useState<string[]>([]);

  const requestedNames = requests.map((request) => request.name);
  const rows: Array<{ name: string; reason: string; requested: boolean }> = [
    ...requests.map((request) => ({ name: request.name, reason: request.reason, requested: true })),
    ...extra
      .filter((name) => !requestedNames.includes(name) && !saved.includes(name))
      .map((name) => ({ name, reason: "", requested: false })),
    ...saved
      .filter((name) => !requestedNames.includes(name))
      .map((name) => ({ name, reason: "", requested: false })),
  ];
  const missing = requests.filter((request) => !saved.includes(request.name)).length;
  const normalizedCustom = customName
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]/g, "_");

  const confirmRemove = async (name: string) => {
    const confirmed = await confirmDialog({
      title: "Remove this key?",
      description: `${name} will be removed from this project.`,
      confirmLabel: "Remove key",
      danger: true,
    });
    if (confirmed) await remove(name);
  };

  return (
    <div className="thin-scroll flex-1 overflow-y-auto">
      <div className="mx-auto max-w-2xl space-y-4 p-5 sm:p-6">
        <header className="flex items-start gap-3.5">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-accent-soft text-primary">
            <KeyRound className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold tracking-tight">Secrets</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Private keys for the services your project uses. They are encrypted, never shown to
              the AI and never placed in your code or preview.
            </p>
          </div>
        </header>

        {missing > 0 && (
          <p role="status" className="rounded-xl border border-primary/30 bg-brand-accent-soft px-4 py-3 text-xs text-foreground">
            The AI is waiting for {missing} key{missing === 1 ? "" : "s"} to finish this project.
          </p>
        )}

        {rows.length === 0 && (
          <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted-foreground">
            No keys yet. Add one below when your project needs a private service.
          </p>
        )}

        <div className="space-y-3">
          {rows.map((row) => (
            <SecretField
              key={row.name}
              name={row.name}
              reason={row.reason}
              requested={row.requested}
              saved={saved.includes(row.name)}
              busy={busy === row.name}
              onSave={(value) => save(row.name, value)}
              onRemove={() => void confirmRemove(row.name)}
            />
          ))}
        </div>

        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            if (!NAME_PATTERN.test(normalizedCustom)) {
              toast.error("Use a name like STRIPE_SECRET_KEY");
              return;
            }
            if (!rows.some((row) => row.name === normalizedCustom))
              setExtra((previous) => [...previous, normalizedCustom]);
            setCustomName("");
          }}
        >
          <input
            aria-label="New key name"
            value={customName}
            onChange={(event) => setCustomName(event.target.value)}
            placeholder="Add another key, e.g. OPENAI_API_KEY"
            className="h-9 min-w-0 flex-1 rounded-lg border border-dashed border-input bg-transparent px-3 font-mono text-xs outline-none focus:border-primary"
          />
          <Button type="submit" variant="outline" size="sm" disabled={!customName.trim()}>
            <Plus /> Add
          </Button>
        </form>

        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-success" /> Encrypted · server-side only
        </p>
      </div>
    </div>
  );
}
