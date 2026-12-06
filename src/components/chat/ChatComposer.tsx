import { useRef, useState, type Dispatch, type RefObject, type SetStateAction } from "react";
import {
  BookOpen,
  ImagePlus,
  KeyRound,
  Loader2,
  PanelRightOpen,
  Plus,
  SendHorizontal,
  Sparkles,
  Square,
} from "lucide-react";
import type { ExecutionMode, ProviderId } from "@/lib/types";
import type { AppPlatform } from "@/lib/app-platforms";
import { IMAGE_LIMIT, IMAGE_TYPES, type ChatAttachment } from "@/lib/chat-features";
import { AGENT_MAX_STEPS } from "@/lib/agent";
import type { PlanningQuestion } from "@/lib/workspace-protocol";
import type { PlanningAnswer } from "@/components/PlanningModal";
import { PlanningModal } from "@/components/PlanningModal";
import { ModelSelector } from "@/components/ModelSelector";
import { ModeSelector } from "@/components/ModeSelector";
import { PlatformSelector } from "@/components/PlatformSelector";
import { VoiceInput } from "@/components/VoiceInput";
import { ChatImages } from "@/components/chat/ChatImages";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ChatComposer({
  input,
  onInputChange,
  inputRef,
  attachments,
  uploading,
  busy,
  streaming,
  enhancing,
  planning,
  agentStep,
  agentStatusText,
  provider,
  model,
  mode,
  appPlatform,
  onSend,
  onStop,
  onEnhance,
  onFiles,
  onRemoveImage,
  onCancelPlanning,
  onSubmitAnswers,
  onNewChat,
  onOpenSkills,
  onOpenSecrets,
  onOpenWorkbench,
  onProviderSelect,
  onModeSelect,
  onPlatformSelect,
}: {
  input: string;
  onInputChange: Dispatch<SetStateAction<string>>;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  attachments: ChatAttachment[];
  uploading: boolean;
  busy: boolean;
  streaming: boolean;
  enhancing: boolean;
  planning: { loading: boolean; questions: PlanningQuestion[] } | null;
  agentStep: number;
  agentStatusText: string;
  provider: ProviderId;
  model: string;
  mode: ExecutionMode;
  appPlatform: AppPlatform;
  onSend: () => void;
  onStop: () => void;
  onEnhance: () => void;
  onFiles: (files: File[]) => void;
  onRemoveImage: (path: string) => void;
  onCancelPlanning: () => void;
  onSubmitAnswers: (answers: PlanningAnswer[]) => void;
  onNewChat: () => void;
  onOpenSkills: () => void;
  onOpenSecrets: () => void;
  onOpenWorkbench: () => void;
  onProviderSelect: (provider: ProviderId, model: string) => void;
  onModeSelect: (mode: ExecutionMode) => void;
  onPlatformSelect: (platform: AppPlatform) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);

  return (
    <div className="relative mx-auto w-full max-w-3xl">
      {planning && (
        <PlanningModal
          loading={planning.loading}
          questions={planning.questions}
          onCancel={onCancelPlanning}
          onSubmit={onSubmitAnswers}
        />
      )}
      {agentStep > 0 && (
        <div role="status" className="mb-2 flex items-center gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3 py-2 text-xs text-foreground">
          <span className="size-2 animate-pulse rounded-full bg-primary" />
          <span className="flex-1">Agent working — step {agentStep} of {AGENT_MAX_STEPS}{agentStatusText ? ` · ${agentStatusText}` : ""}</span>
          <button type="button" className="font-medium text-primary hover:underline" onClick={onStop}>Stop</button>
        </div>
      )}
      <form
        onSubmit={(event) => { event.preventDefault(); onSend(); }}
        onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
        onDrop={(event) => { event.preventDefault(); setDragging(false); onFiles(Array.from(event.dataTransfer.files)); }}
        className={`prompt-shell relative rounded-2xl px-2 pb-1.5 pt-2 ${planning ? "z-50" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          multiple
          className="hidden"
          aria-label="Attach images"
          onChange={(event) => { onFiles(Array.from(event.target.files ?? [])); event.target.value = ""; }}
        />
        {dragging && <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl border-2 border-dashed border-primary bg-background/90 text-sm text-primary"><ImagePlus className="mr-2 size-5" />Drop images</div>}
        {attachments.length > 0 && <div className="px-2 pb-2"><ChatImages attachments={attachments} onRemove={uploading ? undefined : onRemoveImage} /></div>}
        {uploading && <div role="status" className="flex items-center gap-2 px-2 pb-2 text-xs text-muted-foreground"><Loader2 className="size-3 animate-spin" />Uploading images…</div>}
        <textarea
          id="chat-prompt"
          ref={inputRef}
          rows={2}
          dir="auto"
          value={input}
          disabled={planning !== null}
          onChange={(event) => onInputChange(event.target.value)}
          onPaste={(event) => {
            const images = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
            if (images.length) { event.preventDefault(); onFiles(images); }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onSend();
            }
          }}
          placeholder={
            mode === "plan"
              ? "Describe your idea — I will ask a few questions, then write a plan"
              : mode === "agent"
                ? "Give the agent a goal — it plans, builds, reviews and fixes on its own…"
                : mode === "design"
                  ? "Describe the look you want — colours, fonts, layout…"
                  : "Describe what to build or change…"
          }
          className="field-sizing-content max-h-56 min-h-14 w-full resize-none bg-transparent px-3 py-2 text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none"
        />
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-0.5">
            <Button variant="ghost" size="icon" className="prompt-icon shrink-0" disabled={busy || attachments.length >= IMAGE_LIMIT} title="Attach images" aria-label="Attach images" onClick={() => fileInputRef.current?.click()}><ImagePlus className="size-4" /></Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="More actions" title="More actions" className="prompt-icon"><Plus className="size-4" /></button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" side="top" sideOffset={8} className="w-44">
                <DropdownMenuItem disabled={busy} onSelect={onNewChat} className="gap-2 py-2"><Plus className="size-4 text-muted-foreground" /> New chat</DropdownMenuItem>
                <DropdownMenuItem onSelect={onOpenSkills} className="gap-2 py-2"><BookOpen className="size-4 text-muted-foreground" /> Skills</DropdownMenuItem>
                <DropdownMenuItem onSelect={onOpenSecrets} className="gap-2 py-2"><KeyRound className="size-4 text-muted-foreground" /> Project keys</DropdownMenuItem>
                <DropdownMenuItem onSelect={onOpenWorkbench} className="gap-2 py-2"><PanelRightOpen className="size-4 text-muted-foreground" /> Workbench</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <ModelSelector provider={provider} model={model} onSelect={onProviderSelect} />
            <ModeSelector mode={mode} onSelect={onModeSelect} disabled={busy && !streaming} />
            <PlatformSelector platform={appPlatform} onSelect={onPlatformSelect} disabled={busy} />
          </div>
          <div className="flex items-center gap-0.5">
            <button type="button" disabled={enhancing || !input.trim() || busy} onClick={onEnhance} title="Improve my prompt" aria-label="Improve my prompt" className="prompt-icon">
              {enhancing ? <Loader2 className="size-4 animate-spin text-primary" /> : <Sparkles className="size-4" />}
            </button>
            <VoiceInput disabled={busy || planning !== null} onText={(spoken) => onInputChange((current) => current.trim() ? `${current.trimEnd()} ${spoken}` : spoken)} />
            {streaming ? (
              <button type="button" title="Stop generating" aria-label="Stop generating" onClick={onStop} className="prompt-icon text-foreground"><Square className="size-3.5 fill-current" /></button>
            ) : (
              <button type="submit" aria-label="Send" title="Send" disabled={(!input.trim() && !attachments.length) || busy} className="prompt-icon enabled:text-primary"><SendHorizontal className="size-4" /></button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
