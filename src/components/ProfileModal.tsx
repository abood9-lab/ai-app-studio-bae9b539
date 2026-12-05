import { useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  BookOpen,
  Briefcase,
  Calendar,
  Camera,
  FolderKanban,
  ExternalLink,
  Github,
  Globe,
  ImagePlus,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  MessageSquare,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";

interface ProfileModalProps {
  isOpen: boolean;
  profile: UserProfile | null;
  onClose: () => void;
  onSaved: () => void;
  onSignOut: () => void;
}

/** Shrinks an uploaded picture in the browser so it can be kept with the profile. */
async function resizeImage(file: File, maxW: number, maxH: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, maxW / bitmap.width, maxH / bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/webp", 0.82);
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "U";

export function ProfileModal({ isOpen, profile, onClose, onSaved, onSignOut }: ProfileModalProps) {
  const [form, setForm] = useState({
    display_name: "", username: "", bio: "", job_title: "", location: "", website: "", github_username: "",
    photo_url: "", cover_url: "",
  });
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [tab, setTab] = useState<"overview" | "edit">("overview");
  const [saving, setSaving] = useState(false);
  const [stats, setStats] = useState({ projects: 0, chats: 0, skills: 0 });
  const avatarInput = useRef<HTMLInputElement>(null);
  const coverInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!profile) return;
    setForm({
      display_name: profile.display_name || "",
      username: profile.username || "",
      bio: profile.bio || "",
      job_title: profile.job_title || "",
      location: profile.location || "",
      website: profile.website || "",
      github_username: profile.github_username || "",
      photo_url: profile.photo_url || "",
      cover_url: profile.cover_url || "",
    });
    setTags(profile.skills_tags ?? []);
  }, [profile]);

  useEffect(() => {
    if (!isOpen || !profile) return;
    setTab("overview");
    const count = async (table: "projects" | "chats" | "user_skills") => {
      const { count: n } = await supabase.from(table).select("*", { count: "exact", head: true });
      return n ?? 0;
    };
    void Promise.all([count("projects"), count("chats"), count("user_skills")]).then(([projects, chats, skills]) =>
      setStats({ projects, chats, skills }),
    );
  }, [isOpen, profile]);

  if (!isOpen || !profile) return null;

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const pickImage = async (file: File | undefined, key: "photo_url" | "cover_url") => {
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Choose an image file"); return; }
    try {
      const url = key === "photo_url" ? await resizeImage(file, 320, 320) : await resizeImage(file, 1400, 480);
      setForm((f) => ({ ...f, [key]: url }));
      setTab("edit");
    } catch {
      toast.error("Could not read that image");
    }
  };

  const addTag = () => {
    const t = tagDraft.trim().slice(0, 30);
    if (t && !tags.includes(t) && tags.length < 15) setTags([...tags, t]);
    setTagDraft("");
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const website = form.website.trim();
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: form.display_name.trim().slice(0, 128),
        username: form.username.trim().replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 64),
        bio: form.bio.trim().slice(0, 500),
        job_title: form.job_title.trim().slice(0, 100),
        location: form.location.trim().slice(0, 100),
        website: website && !/^https?:\/\//i.test(website) ? `https://${website}` : website,
        github_username: form.github_username.trim().replace(/^@/, "").replace(/[^a-zA-Z0-9-]/g, "").slice(0, 39),
        photo_url: form.photo_url,
        cover_url: form.cover_url,
        skills_tags: tags,
        updated_at: new Date().toISOString(),
      })
      .eq("id", profile.id);
    setSaving(false);
    if (error) {
      toast.error(error.code === "23505" ? "That username is already taken" : error.message);
      return;
    }
    toast.success("Profile updated");
    onSaved();
    setTab("overview");
  };

  const name = form.display_name || profile.email.split("@")[0] || "User";
  const joined = new Date(profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const filled = [form.display_name, form.username, form.bio, form.job_title, form.location, form.photo_url, tags.length ? "x" : ""].filter(Boolean).length;
  const completeness = Math.round((filled / 7) * 100);
  const field = "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground outline-hidden focus:border-primary";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/50 p-3 backdrop-blur-sm sm:p-6">
      <div role="dialog" aria-label="Profile" className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-2xl">
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
          {/* Cover */}
          <div className="profile-cover relative h-40 sm:h-52">
            {form.cover_url && <img src={form.cover_url} alt="" className="absolute inset-0 size-full object-cover" />}
            <div className="absolute inset-0 bg-linear-to-t from-card/70 via-transparent to-transparent" />
            <button type="button" onClick={onClose} aria-label="Close profile" className="absolute right-4 top-4 rounded-full bg-background/80 p-2 text-foreground backdrop-blur hover:bg-background">
              <X className="size-4" />
            </button>
            <button type="button" onClick={() => coverInput.current?.click()} className="absolute bottom-3 right-4 inline-flex items-center gap-1.5 rounded-full bg-background/80 px-3 py-1.5 text-xs font-medium text-foreground backdrop-blur hover:bg-background">
              <ImagePlus className="size-3.5" /> Change cover
            </button>
            <input ref={coverInput} type="file" accept="image/*" hidden onChange={(e) => void pickImage(e.target.files?.[0], "cover_url")} />
          </div>

          {/* Identity */}
          <div className="relative px-5 pb-5 sm:px-8">
            <div className="-mt-14 flex flex-col gap-4 sm:-mt-16 sm:flex-row sm:items-end sm:justify-between">
              <div className="relative w-fit">
                <div className="size-28 overflow-hidden rounded-3xl border-4 border-card bg-primary/15 shadow-xl sm:size-32">
                  {form.photo_url ? (
                    <img src={form.photo_url} alt={name} className="size-full object-cover" />
                  ) : (
                    <span className="flex size-full items-center justify-center text-3xl font-bold text-primary">{initials(name)}</span>
                  )}
                </div>
                <button type="button" onClick={() => avatarInput.current?.click()} aria-label="Change photo" className="absolute -bottom-1 -right-1 rounded-full border-2 border-card bg-primary p-2 text-primary-foreground shadow-md hover:opacity-90">
                  <Camera className="size-3.5" />
                </button>
                <input ref={avatarInput} type="file" accept="image/*" hidden onChange={(e) => void pickImage(e.target.files?.[0], "photo_url")} />
              </div>
              <div className="flex flex-wrap gap-2">
                {profile.username && (
                  <a href={`/u/${encodeURIComponent(profile.username)}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input bg-background px-3 text-xs font-medium hover:bg-accent">
                    <ExternalLink className="size-3.5" /> Public profile
                  </a>
                )}
                <Button type="button" variant={tab === "edit" ? "default" : "outline"} size="sm" onClick={() => setTab(tab === "edit" ? "overview" : "edit")}>
                  {tab === "edit" ? "View profile" : "Edit profile"}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={onSignOut} className="gap-1.5 text-destructive">
                  <LogOut className="size-3.5" /> Sign out
                </Button>
              </div>
            </div>

            <div className="mt-4 min-w-0">
              <h2 className="flex items-center gap-1.5 truncate text-2xl font-bold tracking-tight text-foreground">
                {name} <BadgeCheck className="size-5 shrink-0 text-primary" />
              </h2>
              <p className="text-sm text-muted-foreground">
                {form.username ? `@${form.username}` : profile.email}
                {form.job_title && <span> · {form.job_title}</span>}
              </p>
            </div>

            {tab === "overview" ? (
              <div className="mt-5 space-y-5">
                {form.bio && <p className="max-w-2xl text-sm leading-relaxed text-foreground/90" dir="auto">{form.bio}</p>}
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
                  {form.location && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{form.location}</span>}
                  {form.website && <a href={form.website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline"><Globe className="size-3.5" />{form.website.replace(/^https?:\/\//, "")}</a>}
                  {form.github_username && <a href={`https://github.com/${form.github_username}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-foreground"><Github className="size-3.5" />{form.github_username}</a>}
                  <span className="inline-flex items-center gap-1.5"><Mail className="size-3.5" />{profile.email}</span>
                  <span className="inline-flex items-center gap-1.5"><Calendar className="size-3.5" />Joined {joined}</span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {([
                    ["Projects", stats.projects, FolderKanban],
                    ["Chats", stats.chats, MessageSquare],
                    ["Skills", stats.skills, BookOpen],
                  ] as const).map(([label, value, Icon]) => (
                    <div key={label} className="rounded-2xl border border-border bg-background p-4">
                      <Icon className="size-4 text-primary" />
                      <p className="mt-2 text-2xl font-bold tabular-nums text-foreground">{value}</p>
                      <p className="text-xs text-muted-foreground">{label}</p>
                    </div>
                  ))}
                </div>

                {tags.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Expertise</h3>
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((t) => <span key={t} className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{t}</span>)}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-border bg-muted/40 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-foreground">Profile strength</span>
                    <span className="font-semibold text-primary">{completeness}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-border">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${completeness}%` }} />
                  </div>
                  {completeness < 100 && (
                    <button type="button" onClick={() => setTab("edit")} className="mt-2 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                      Complete your profile
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSave} className="mt-5 grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-medium text-foreground">Display name<input value={form.display_name} onChange={set("display_name")} maxLength={128} className={`${field} mt-1`} /></label>
                <label className="text-xs font-medium text-foreground">Username<input value={form.username} onChange={set("username")} maxLength={64} className={`${field} mt-1`} /></label>
                <label className="text-xs font-medium text-foreground"><span className="inline-flex items-center gap-1"><Briefcase className="size-3" />Job title</span><input value={form.job_title} onChange={set("job_title")} maxLength={100} placeholder="Full-stack developer" className={`${field} mt-1`} /></label>
                <label className="text-xs font-medium text-foreground"><span className="inline-flex items-center gap-1"><MapPin className="size-3" />Location</span><input value={form.location} onChange={set("location")} maxLength={100} placeholder="Amman, Jordan" className={`${field} mt-1`} /></label>
                <label className="text-xs font-medium text-foreground"><span className="inline-flex items-center gap-1"><Globe className="size-3" />Website</span><input value={form.website} onChange={set("website")} maxLength={200} placeholder="https://" className={`${field} mt-1`} /></label>
                <label className="text-xs font-medium text-foreground"><span className="inline-flex items-center gap-1"><Github className="size-3" />GitHub username</span><input value={form.github_username} onChange={set("github_username")} maxLength={39} className={`${field} mt-1`} /></label>
                <label className="text-xs font-medium text-foreground sm:col-span-2">Bio<textarea dir="auto" rows={3} value={form.bio} onChange={set("bio")} maxLength={500} className={`${field} mt-1 resize-none`} /><span className="mt-0.5 block text-end text-[10px] text-muted-foreground">{form.bio.length}/500</span></label>
                <div className="sm:col-span-2">
                  <span className="text-xs font-medium text-foreground">Expertise</span>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 rounded-lg border border-input bg-background p-2">
                    {tags.map((t) => (
                      <span key={t} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs text-primary">
                        {t}
                        <button type="button" aria-label={`Remove ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))}><X className="size-3" /></button>
                      </span>
                    ))}
                    <input value={tagDraft} onChange={(e) => setTagDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag(); } }} onBlur={addTag} placeholder="React, UI design… (Enter)" className="min-w-32 flex-1 bg-transparent px-1 text-sm outline-hidden" />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1 sm:col-span-2">
                  <Button type="button" variant="outline" onClick={() => setTab("overview")}>Cancel</Button>
                  <Button type="submit" disabled={saving}>{saving && <Loader2 className="mr-2 size-4 animate-spin" />}Save changes</Button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
