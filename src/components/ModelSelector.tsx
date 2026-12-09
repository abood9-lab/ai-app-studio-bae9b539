import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, KeyRound, Search } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ProviderLogo } from "@/components/models/ProviderLogo";
import type { ModelInfo, ModelsApiResponse, ProviderCatalog, ProviderId } from "@/lib/types";

interface ModelSelectorProps {
  provider: ProviderId;
  model: string;
  onSelect: (provider: ProviderId, model: string) => void;
}

const PROVIDER_TAGLINE: Record<ProviderId, string> = {
  lovable: "Built in, no key needed",
  openrouter: "Hundreds of models, one key",
  groq: "Ultra-fast inference",
  gemini: "Google Gemini family",
};

/** A provider's model list gets a search field once it is longer than this. */
const SEARCH_FROM = 8;

function ProviderModels({
  catalog,
  selectedModel,
  onPick,
}: {
  catalog: ProviderCatalog;
  selectedModel: string | null;
  onPick: (model: ModelInfo) => void;
}) {
  const [query, setQuery] = useState("");
  const models = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog.models;
    return catalog.models.filter(
      (m) => m.name.toLowerCase().includes(q) || m.id.toLowerCase().includes(q),
    );
  }, [catalog.models, query]);

  return (
    <DropdownMenuSubContent
      sideOffset={8}
      alignOffset={-6}
      collisionPadding={8}
      className="flex max-h-[min(70vh,26rem)] w-[min(20rem,calc(100vw-1rem))] flex-col rounded-xl p-0"
    >
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <ProviderLogo provider={catalog.id} className="size-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">{catalog.name}</span>
        <span className="shrink-0 text-[10px] text-muted-foreground">
          {catalog.models.length} {catalog.models.length === 1 ? "model" : "models"}
        </span>
      </div>
      {!catalog.configured && (
        <p className="flex items-center gap-1.5 border-b border-border bg-secondary/50 px-3 py-1.5 text-[11px] text-muted-foreground">
          <KeyRound className="size-3 shrink-0" /> Uses built-in AI until a key is added
        </p>
      )}
      {catalog.models.length > SEARCH_FROM && (
        <div className="relative border-b border-border">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            // Keep the menu's type-to-jump and arrow keys from stealing what is typed here.
            onKeyDown={(e) => {
              if (e.key !== "Escape") e.stopPropagation();
            }}
            placeholder={`Search ${catalog.name} models…`}
            aria-label={`Search ${catalog.name} models`}
            className="h-9 w-full bg-transparent pl-9 pr-3 text-xs outline-hidden placeholder:text-muted-foreground"
          />
        </div>
      )}
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-1">
        {models.length === 0 && (
          <p className="px-3 py-6 text-center text-xs text-muted-foreground">No models match.</p>
        )}
        {models.map((m) => {
          const selected = m.id === selectedModel;
          return (
            <DropdownMenuItem
              key={m.id}
              onSelect={() => onPick(m)}
              className="items-start gap-2.5 rounded-lg px-2.5 py-2"
            >
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2">
                  <span className="truncate text-[13px] font-semibold text-foreground">
                    {m.name}
                  </span>
                  {m.pricing && (
                    <span className="ml-auto shrink-0 text-[10px] text-muted-foreground">
                      {m.pricing}
                    </span>
                  )}
                </span>
                <span className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                  {m.description}
                </span>
                {m.capabilities.length > 0 && (
                  <span className="mt-1.5 flex flex-wrap gap-1">
                    {m.capabilities.slice(0, 4).map((c) => (
                      <span
                        key={c}
                        className="rounded-md border border-border bg-background px-1.5 py-px text-[10px] text-muted-foreground"
                      >
                        {c}
                      </span>
                    ))}
                  </span>
                )}
              </span>
              <Check
                className={`mt-0.5 size-4 shrink-0 text-primary ${selected ? "" : "invisible"}`}
                aria-hidden={!selected}
              />
            </DropdownMenuItem>
          );
        })}
      </div>
    </DropdownMenuSubContent>
  );
}

export function ModelSelector({ provider, model, onSelect }: ModelSelectorProps) {
  const [catalog, setCatalog] = useState<ModelsApiResponse | null>(null);

  useEffect(() => {
    fetch("/api/models")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ModelsApiResponse | null) => {
        if (data) setCatalog(data);
      })
      .catch(() => {});
  }, []);

  const providers = catalog?.providers ?? [];
  const current = providers.find((p) => p.id === provider)?.models.find((m) => m.id === model);
  const label = current?.name ?? model.split("/").pop() ?? "Choose model";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Model: ${label}`}
          className="group inline-flex h-8 min-w-0 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-foreground transition-colors hover:bg-secondary data-[state=open]:bg-secondary"
        >
          <ProviderLogo provider={provider} className="size-3.5 shrink-0" />
          <span className="max-w-[140px] truncate">{label}</span>
          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side="top"
        sideOffset={8}
        collisionPadding={8}
        className="w-64 rounded-xl p-1.5"
      >
        <DropdownMenuLabel className="px-2 pb-1.5 pt-1 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
          Select model
        </DropdownMenuLabel>
        {!catalog && (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">Loading models…</p>
        )}
        {providers.map((p) => {
          const active = p.id === provider;
          return (
            <DropdownMenuSub key={p.id}>
              <DropdownMenuSubTrigger className="gap-2.5 rounded-lg px-2 py-2 [&>svg:last-child]:text-muted-foreground">
                <span
                  className={`flex size-8 shrink-0 items-center justify-center rounded-lg border ${active ? "border-primary/40 bg-accent" : "border-border bg-background"}`}
                >
                  <ProviderLogo provider={p.id} className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-[13px] font-semibold text-foreground">
                      {p.name}
                    </span>
                    {active && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
                  </span>
                  <span className="block truncate text-[11px] font-normal text-muted-foreground">
                    {active && current ? current.name : PROVIDER_TAGLINE[p.id]}
                  </span>
                </span>
                {!p.configured && (
                  <span className="shrink-0 rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                    Key
                  </span>
                )}
              </DropdownMenuSubTrigger>
              <DropdownMenuPortal>
                <ProviderModels
                  catalog={p}
                  selectedModel={active ? model : null}
                  onPick={(m) => onSelect(m.provider, m.id)}
                />
              </DropdownMenuPortal>
            </DropdownMenuSub>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
