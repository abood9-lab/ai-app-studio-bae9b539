import { useState, type ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronDown,
  Copy,
  EyeOff,
  Paintbrush,
  RotateCcw,
  Sparkles,
  Trash2,
  Undo2,
  Wand2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  FONT_PRESETS,
  GRADIENT_PRESETS,
  SHADOW_PRESETS,
  describeDesignChange,
  type DesignChange,
  type DesignPick,
} from "@/lib/design-mode";

interface Props {
  pick: DesignPick | null;
  change: DesignChange;
  busy: boolean;
  canUndo: boolean;
  canSave: boolean;
  onChange: (change: DesignChange) => void;
  onUndo: () => void;
  onReset: () => void;
  onClose: () => void;
  onSave: () => void;
}

type TextKey = "fontSize" | "lineHeight" | "letterSpacing" | "padding" | "margin" | "radius" | "width" | "height" | "borderWidth";

/** One-click looks that set several properties at once. */
const STYLE_PRESETS: Array<{ label: string; change: DesignChange }> = [
  { label: "Pill", change: { radius: "999px", padding: "10px 22px", fontWeight: "600" } },
  { label: "Card", change: { radius: "16px", padding: "24px", background: "#ffffff", shadow: SHADOW_PRESETS.medium } },
  { label: "Glass", change: { radius: "16px", background: "#ffffff", opacity: "0.85", shadow: SHADOW_PRESETS.soft, borderWidth: "1px", borderStyle: "solid", borderColor: "#e5e7eb" } },
  { label: "Bold title", change: { fontSize: "40px", fontWeight: "800", letterSpacing: "-0.02em", lineHeight: "1.1" } },
  { label: "Outline", change: { background: "#ffffff", borderWidth: "2px", borderStyle: "solid", borderColor: "#7c3aed", color: "#7c3aed" } },
  { label: "Neon", change: { background: "#0f172a", color: "#a78bfa", shadow: SHADOW_PRESETS.glow, radius: "12px" } },
];

const inputClass = "mt-1 h-8 w-full rounded-md border border-input bg-background px-2 text-xs outline-hidden focus:border-primary";

function Section({ title, children, open = true }: { title: string; children: ReactNode; open?: boolean }) {
  const [expanded, setExpanded] = useState(open);
  return (
    <section className="border-b border-border pb-3 last:border-b-0">
      <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="flex w-full items-center justify-between py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground">
        {title}
        <ChevronDown className={`size-3.5 transition-transform ${expanded ? "" : "-rotate-90"}`} />
      </button>
      {expanded && <div className="mt-2 space-y-2">{children}</div>}
    </section>
  );
}

export function DesignTools({ pick, change, busy, canUndo, canSave, onChange, onUndo, onReset, onClose, onSave }: Props) {
  const set = (patch: DesignChange) => onChange({ ...change, ...patch });
  const field = (key: TextKey, label: string, placeholder?: string) => (
    <label key={key} className="text-xs">
      {label}
      <input value={change[key] ?? pick?.[key] ?? ""} placeholder={placeholder} onChange={(e) => set({ [key]: e.target.value })} className={inputClass} />
    </label>
  );
  const opacity = Number(change.opacity ?? pick?.opacity ?? 1);
  const pending = pick ? describeDesignChange(pick, change) : "";

  return (
    <aside aria-label="Design tools" className="flex max-h-[45%] shrink-0 flex-col border-t border-border bg-card text-card-foreground sm:max-h-none sm:w-72 sm:border-l sm:border-t-0">
      <div className="flex h-11 shrink-0 items-center gap-2 border-b border-border px-3">
        <Paintbrush className="size-4 text-primary" /><h2 className="flex-1 text-xs font-semibold">Design tools</h2>
        <Button variant="ghost" size="icon" className="size-7" title="Undo edit" aria-label="Undo design edit" disabled={!canUndo || busy} onClick={onUndo}><Undo2 /></Button>
        <Button variant="ghost" size="icon" className="size-7" title="Reset element" aria-label="Reset element" disabled={!pick || busy || !pending} onClick={onReset}><RotateCcw /></Button>
        <Button variant="ghost" size="icon" className="size-7" title="Close design tools" aria-label="Close design tools" onClick={onClose}><X /></Button>
      </div>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-3">
        {!pick ? (
          <div className="space-y-2 py-6 text-center text-xs text-muted-foreground">
            <Wand2 className="mx-auto size-6 text-primary/60" />
            <p>Click any element in the preview to edit it.</p>
          </div>
        ) : (
          <fieldset disabled={busy} className="space-y-3 disabled:opacity-60">
            <div className="min-w-0 border-b border-border pb-3"><span className="text-xs font-semibold">&lt;{pick.tag}&gt;</span><p className="mt-1 truncate font-mono text-[10px] text-muted-foreground" title={pick.selector}>{pick.selector}</p></div>

            <Section title="Quick styles">
              <div className="grid grid-cols-3 gap-1.5">
                {STYLE_PRESETS.map((preset) => (
                  <Button key={preset.label} type="button" variant="outline" size="sm" className="h-8 px-1 text-[11px]" onClick={() => set(preset.change)}>{preset.label}</Button>
                ))}
              </div>
            </Section>

            {pick.text !== "" && (
              <Section title="Content">
                <textarea aria-label="Text" dir="auto" rows={2} value={change.text ?? pick.text} onChange={(e) => set({ text: e.target.value })} className="w-full resize-none rounded-md border border-input bg-background p-2 text-xs outline-hidden focus:border-primary" />
              </Section>
            )}

            <Section title="Colors">
              <div className="grid grid-cols-2 gap-2">
                {([["color", "Text color"], ["background", "Background"]] as const).map(([key, label]) => (
                  <label key={key} className="text-xs">{label}<input type="color" value={change[key] || pick[key] || "#ffffff"} onChange={(e) => set({ [key]: e.target.value, ...(key === "background" ? { gradient: undefined } : {}) })} className="mt-1.5 h-8 w-full cursor-pointer rounded-md border border-input bg-background" /></label>
                ))}
              </div>
              <p className="text-[11px] text-muted-foreground">Gradients</p>
              <div className="flex gap-1.5" role="group" aria-label="Gradient presets">
                {Object.entries(GRADIENT_PRESETS).map(([name, value]) => (
                  <button key={name} type="button" title={name} aria-label={`Gradient ${name}`} aria-pressed={change.gradient === value} onClick={() => set({ gradient: change.gradient === value ? undefined : value })} className={`size-7 rounded-full border-2 ${change.gradient === value ? "border-foreground" : "border-transparent"}`} style={{ backgroundImage: value }} />
                ))}
              </div>
            </Section>

            <Section title="Typography">
              <label className="block text-xs">Font<select value={change.fontFamily ?? ""} onChange={(e) => set({ fontFamily: e.target.value || undefined })} className={inputClass}><option value="">Current</option>{FONT_PRESETS.map((font) => <option key={font} value={font}>{font.split(",")[0]?.replace(/'/g, "")}</option>)}</select></label>
              <div className="grid grid-cols-3 gap-2">{field("fontSize", "Size")}{field("lineHeight", "Line")}{field("letterSpacing", "Spacing")}</div>
              <label className="block text-xs">Weight<select value={change.fontWeight ?? pick.fontWeight} onChange={(e) => set({ fontWeight: e.target.value })} className={inputClass}>{[100, 200, 300, 400, 500, 600, 700, 800, 900].map((weight) => <option key={weight} value={weight}>{weight}</option>)}</select></label>
              <div className="flex gap-1" role="group" aria-label="Text alignment">{([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([value, Icon]) => <Button key={value} type="button" variant={(change.textAlign ?? pick.textAlign) === value ? "secondary" : "ghost"} size="icon" className="h-8 flex-1" title={`Align ${value}`} aria-label={`Align ${value}`} aria-pressed={(change.textAlign ?? pick.textAlign) === value} onClick={() => set({ textAlign: value })}><Icon /></Button>)}</div>
            </Section>

            <Section title="Size & spacing">
              <div className="grid grid-cols-2 gap-2">{field("width", "Width", "auto")}{field("height", "Height", "auto")}{field("padding", "Padding")}{field("margin", "Margin")}</div>
            </Section>

            <Section title="Border & effects">
              <div className="grid grid-cols-2 gap-2">
                {field("radius", "Corners")}
                {field("borderWidth", "Border")}
                <label className="text-xs">Style<select value={change.borderStyle ?? pick.borderStyle ?? "none"} onChange={(e) => set({ borderStyle: e.target.value })} className={inputClass}>{["none", "solid", "dashed", "dotted", "double"].map((style) => <option key={style}>{style}</option>)}</select></label>
                <label className="text-xs">Border color<input type="color" value={change.borderColor || pick.borderColor || "#000000"} onChange={(e) => set({ borderColor: e.target.value })} className="mt-1 h-8 w-full cursor-pointer rounded-md border border-input bg-background" /></label>
              </div>
              <p className="text-[11px] text-muted-foreground">Shadow</p>
              <div className="grid grid-cols-5 gap-1" role="group" aria-label="Shadow presets">
                {Object.entries(SHADOW_PRESETS).map(([name, value]) => (
                  <Button key={name} type="button" variant={change.shadow === value ? "secondary" : "ghost"} size="sm" className="h-7 px-0 text-[10px] capitalize" aria-pressed={change.shadow === value} onClick={() => set({ shadow: value })}>{name}</Button>
                ))}
              </div>
              <label className="block text-xs">Opacity <span className="text-muted-foreground">{Math.round(opacity * 100)}%</span>
                <input type="range" min={0} max={1} step={0.05} value={opacity} onChange={(e) => set({ opacity: e.target.value })} className="mt-1 w-full accent-primary" />
              </label>
            </Section>

            <Section title="Element">
              <div className="grid grid-cols-3 gap-1.5">
                <Button type="button" variant={change.hidden ? "secondary" : "outline"} size="sm" className="h-8 text-[11px]" aria-pressed={!!change.hidden} onClick={() => set({ hidden: !change.hidden })}><EyeOff />Hide</Button>
                <Button type="button" variant={change.duplicate ? "secondary" : "outline"} size="sm" className="h-8 text-[11px]" aria-pressed={!!change.duplicate} onClick={() => set({ duplicate: !change.duplicate })}><Copy />Copy</Button>
                <Button type="button" variant={change.remove ? "destructive" : "outline"} size="sm" className="h-8 text-[11px]" aria-pressed={!!change.remove} onClick={() => set({ remove: !change.remove })}><Trash2 />Delete</Button>
              </div>
            </Section>
          </fieldset>
        )}
      </div>
      <div className="shrink-0 border-t border-border p-3"><Button size="sm" className="w-full" disabled={busy || !canSave || !pick || !pending} onClick={onSave}><Sparkles />Save design</Button></div>
    </aside>
  );
}
