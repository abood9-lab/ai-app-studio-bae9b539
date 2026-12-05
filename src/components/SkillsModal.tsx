import { useCallback, useEffect, useState } from "react";
import { BookOpen, Loader2, Plus, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";

interface Skill {
  id: string;
  name: string;
  description: string;
  instructions: string;
  enabled: boolean;
}

const STARTERS: Array<Omit<Skill, "id" | "enabled">> = [
  { name: "Arabic RTL first", description: "Every app supports Arabic and right-to-left", instructions: "Build every interface with dir=\"rtl\" support, Arabic copy by default and fonts that render Arabic well (e.g. Cairo or Tajawal)." },
  { name: "Accessible UI", description: "WCAG friendly markup", instructions: "Use semantic HTML, labels on every input, visible focus states and color contrast of at least 4.5:1." },
  { name: "Clean code", description: "Small files and clear names", instructions: "Split code into small focused files, use descriptive names and add short comments only where logic is not obvious." },
];

/** Skills are reusable instructions the AI follows on every request while they are switched on. */
export function SkillsModal({ isOpen, userId, onClose }: { isOpen: boolean; userId: string | undefined; onClose: () => void }) {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState({ name: "", description: "", instructions: "" });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("user_skills")
      .select("id, name, description, instructions, enabled")
      .order("created_at", { ascending: true });
    setLoading(false);
    if (error) toast.error(error.message);
    else setSkills(data ?? []);
  }, [userId]);

  useEffect(() => {
    if (isOpen) void load();
  }, [isOpen, load]);

  if (!isOpen) return null;

  const add = async (skill = draft) => {
    if (!userId || !skill.name.trim() || !skill.instructions.trim()) {
      toast.error("Give the skill a name and instructions");
      return;
    }
    setSaving(true);
    const { error } = await supabase.from("user_skills").insert({
      user_id: userId,
      name: skill.name.trim().slice(0, 80),
      description: skill.description.trim().slice(0, 200),
      instructions: skill.instructions.trim().slice(0, 4000),
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    setDraft({ name: "", description: "", instructions: "" });
    toast.success("Skill added");
    void load();
  };

  const toggle = async (skill: Skill) => {
    setSkills((list) => list.map((s) => (s.id === skill.id ? { ...s, enabled: !s.enabled } : s)));
    const { error } = await supabase.from("user_skills").update({ enabled: !skill.enabled, updated_at: new Date().toISOString() }).eq("id", skill.id);
    if (error) {
      toast.error(error.message);
      void load();
    }
  };

  const remove = async (skill: Skill) => {
    const { error } = await supabase.from("user_skills").delete().eq("id", skill.id);
    if (error) { toast.error(error.message); return; }
    setSkills((list) => list.filter((s) => s.id !== skill.id));
  };

  const field = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-hidden focus:border-primary";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm">
      <div role="dialog" aria-label="Skills" className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
        <div className="flex items-start justify-between border-b border-border p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <BookOpen className="size-5" />
            </span>
            <div>
              <h2 className="text-lg font-bold text-foreground">Skills</h2>
              <p className="text-xs text-muted-foreground">Instructions the AI follows on every request while switched on.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close skills" className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <div className="thin-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
          <section className="space-y-2">
            {loading ? (
              <div className="flex justify-center py-6"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
            ) : skills.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">No skills yet. Add your own or start from a suggestion below.</p>
            ) : (
              skills.map((skill) => (
                <div key={skill.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-xl border border-border bg-background p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">{skill.name}</p>
                    {skill.description && <p className="truncate text-xs text-muted-foreground">{skill.description}</p>}
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground/80" dir="auto">{skill.instructions}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Switch checked={skill.enabled} onCheckedChange={() => void toggle(skill)} aria-label={`Use ${skill.name}`} />
                    <button type="button" onClick={() => void remove(skill)} aria-label={`Delete ${skill.name}`} className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-destructive">
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
          <section className="space-y-2 rounded-xl border border-border bg-muted/40 p-4">
            <h3 className="text-sm font-semibold text-foreground">New skill</h3>
            <input aria-label="Skill name" placeholder="Name" value={draft.name} maxLength={80} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={field} />
            <input aria-label="Skill description" placeholder="Short description (optional)" value={draft.description} maxLength={200} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className={field} />
            <textarea aria-label="Skill instructions" dir="auto" rows={4} placeholder="What should the AI always do?" value={draft.instructions} maxLength={4000} onChange={(e) => setDraft({ ...draft, instructions: e.target.value })} className={`${field} resize-none`} />
            <div className="flex justify-end">
              <Button type="button" disabled={saving} onClick={() => void add()} className="gap-1.5">
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Add skill
              </Button>
            </div>
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Suggestions</h3>
            <div className="grid gap-2 sm:grid-cols-3">
              {STARTERS.filter((s) => !skills.some((k) => k.name === s.name)).map((starter) => (
                <button key={starter.name} type="button" onClick={() => void add(starter)} className="rounded-xl border border-border bg-background p-3 text-left transition-colors hover:border-primary/50">
                  <Sparkles className="mb-1.5 size-3.5 text-primary" />
                  <p className="text-xs font-semibold text-foreground">{starter.name}</p>
                  <p className="text-[11px] text-muted-foreground">{starter.description}</p>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
