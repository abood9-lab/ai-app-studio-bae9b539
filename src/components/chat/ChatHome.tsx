import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Blocks,
  Code2,
  FileCode2,
  FolderOpen,
  Globe2,
  LayoutDashboard,
  Lock,
  RefreshCw,
  Rocket,
  ShoppingBag,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { AppPlatform } from "@/lib/app-platforms";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ChatUsageSummary } from "@/components/chat/ChatUsageSummary";

export type ChatProject = Pick<
  Tables<"projects">,
  "id" | "name" | "description" | "total_files" | "updated_at" | "visibility"
>;

const PROJECT_SELECT = "id,name,description,total_files,updated_at,visibility";
const PROJECT_STYLES = [
  { icon: LayoutDashboard, className: "from-chart-1/25 via-card to-chart-3/10 text-chart-1" },
  { icon: Code2, className: "from-chart-3/25 via-card to-chart-1/10 text-chart-3" },
  { icon: Rocket, className: "from-chart-4/25 via-card to-chart-2/10 text-chart-4" },
] as const;

const TEMPLATES: Array<{
  title: string;
  description: string;
  prompt: string;
  platform: AppPlatform;
  icon: typeof Blocks;
  tone: string;
}> = [
  {
    title: "SaaS dashboard",
    description: "Analytics, customers and saved settings",
    prompt: "Build a polished SaaS analytics dashboard with responsive charts, customer management, search, filters, and saved user settings. Include realistic sample data and a complete responsive design.",
    platform: "web",
    icon: LayoutDashboard,
    tone: "bg-chart-1/10 text-chart-1",
  },
  {
    title: "Online store",
    description: "Products, cart and a refined storefront",
    prompt: "Build a professional online store with a distinctive homepage, product catalog, categories, search, product details, shopping cart, and a clear checkout flow. Make it fast, accessible and mobile friendly.",
    platform: "web",
    icon: ShoppingBag,
    tone: "bg-chart-2/10 text-chart-2",
  },
  {
    title: "Portfolio website",
    description: "Work, story and contact in one place",
    prompt: "Build a high-end personal portfolio with a memorable hero, selected projects, about section, skills, testimonials, and a working contact form. Use a distinctive editorial visual direction and subtle motion.",
    platform: "web",
    icon: Sparkles,
    tone: "bg-chart-3/10 text-chart-3",
  },
  {
    title: "Flutter mobile app",
    description: "A complete Material 3 mobile experience",
    prompt: "Build a Flutter habit tracker with onboarding, a daily dashboard, streaks, progress statistics, local persistence, reminders settings, and polished Material 3 light and dark themes. Include tests and setup instructions.",
    platform: "flutter",
    icon: Smartphone,
    tone: "bg-chart-5/10 text-chart-5",
  },
];

export function ChatHome({
  userId,
  composer,
  streaming,
  onOpenProject,
  onUseTemplate,
}: {
  userId: string;
  composer: ReactNode;
  streaming: boolean;
  onOpenProject: (project: ChatProject) => void;
  onUseTemplate: (prompt: string, platform: AppPlatform) => void;
}) {
  const [projects, setProjects] = useState<ChatProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const loadProjects = useCallback(async () => {
    setLoading(true);
    const { data, error: queryError } = await supabase
      .from("projects")
      .select(PROJECT_SELECT)
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false })
      .limit(6);
    setProjects(data ?? []);
    setError(Boolean(queryError));
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  const scrollToProjects = () => {
    document.getElementById("your-projects")?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="thin-scroll flex-1 overflow-y-auto">
      <section className="app-backdrop relative flex min-h-[calc(100dvh-4.5rem)] items-center justify-center overflow-hidden px-4 py-12 sm:px-6">
        <div aria-hidden className="hero-aurora pointer-events-none absolute inset-0" />
        <div className="reveal-up relative mx-auto flex w-full max-w-4xl flex-col items-center text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3.5 py-1.5 text-xs text-muted-foreground shadow-sm backdrop-blur">
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
              <span className="relative inline-flex size-2 rounded-full bg-success" />
            </span>
            Your AI product studio is ready
          </span>
          <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-[1.05] tracking-tighter sm:text-6xl">
            Turn your next idea into <span className="text-gradient">something real.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Describe what you want. Whiterchat plans, writes, checks and previews your app in one focused workspace.
          </p>
          <div className="mt-9 w-full text-start">{composer}</div>
          <button type="button" onClick={scrollToProjects} className="group mt-8 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
            Continue where you left off
            <ArrowDown className="size-3.5 transition-transform group-hover:translate-y-0.5" />
          </button>
        </div>
      </section>

      <div className="border-t border-border bg-background px-4 pb-20 sm:px-6 lg:px-8">
        <section id="your-projects" aria-labelledby="projects-title" className="mx-auto max-w-6xl scroll-mt-6 py-14 sm:py-16">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">Your workspace</p>
              <h2 id="projects-title" className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Pick up where you left off.</h2>
              <p className="mt-2 text-sm text-muted-foreground">Your latest saved projects, ready to open and keep building.</p>
            </div>
            <Button variant="ghost" size="icon" aria-label="Refresh projects" title="Refresh projects" onClick={() => void loadProjects()} disabled={loading}>
              <RefreshCw className={loading ? "animate-spin" : ""} />
            </Button>
          </div>

          {loading ? (
            <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-64 rounded-3xl" />)}</div>
          ) : error ? (
            <div className="mt-8 rounded-3xl border border-border bg-card p-8 text-center">
              <p className="text-sm text-muted-foreground">Your projects could not be loaded.</p>
              <Button variant="outline" className="mt-4" onClick={() => void loadProjects()}>Try again</Button>
            </div>
          ) : projects.length === 0 ? (
            <div className="mt-8 flex flex-col items-center rounded-3xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><FolderOpen className="size-5" /></span>
              <h3 className="mt-4 font-semibold">Your first project starts above</h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">Write a prompt or choose a quick start below. Your generated files will be saved here automatically.</p>
              <Button variant="outline" className="mt-5" onClick={() => { const prompt = document.getElementById("chat-prompt"); prompt?.scrollIntoView({ behavior: "smooth", block: "center" }); prompt?.focus({ preventScroll: true }); }}>Start building</Button>
            </div>
          ) : (
            <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {projects.map((project, index) => {
                const style = PROJECT_STYLES[index % PROJECT_STYLES.length] ?? PROJECT_STYLES[0];
                const Icon = style.icon;
                const isPublic = project.visibility === "public";
                return (
                  <button key={project.id} type="button" onClick={() => onOpenProject(project)} className="bento-card group flex min-h-64 flex-col p-3 text-left">
                    <div className={`relative flex h-32 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${style.className}`}>
                      <div aria-hidden className="absolute inset-0 app-backdrop opacity-60" />
                      <span className="relative flex size-14 items-center justify-center rounded-2xl border border-border bg-card/80 shadow-elevated backdrop-blur transition-transform duration-300 group-hover:-translate-y-1 group-hover:rotate-2"><Icon className="size-6" /></span>
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full border border-border bg-card/80 px-2 py-1 text-[10px] font-medium text-muted-foreground backdrop-blur">
                        {isPublic ? <Globe2 className="size-2.5" /> : <Lock className="size-2.5" />}{isPublic ? "Public" : "Private"}
                      </span>
                    </div>
                    <div className="relative flex flex-1 flex-col px-2 pb-2 pt-4">
                      <div className="flex items-start justify-between gap-3"><h3 dir="auto" className="line-clamp-1 font-semibold">{project.name}</h3><ArrowUpRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" /></div>
                      <p dir="auto" className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{project.description || "Open this project to continue editing, previewing and shipping your app."}</p>
                      <div className="mt-auto flex items-center gap-3 pt-4 text-[11px] text-muted-foreground"><span className="inline-flex items-center gap-1"><FileCode2 className="size-3" />{project.total_files} files</span><span>{new Date(project.updated_at).toLocaleDateString()}</span></div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section aria-labelledby="quick-start-title" className="mx-auto grid max-w-6xl gap-6 border-t border-border pt-14 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-primary">Quick starts</p>
            <h2 id="quick-start-title" className="mt-2 text-3xl font-bold tracking-tight">A head start, still your idea.</h2>
            <p className="mt-2 text-sm text-muted-foreground">Choose a starting point, then edit every word before sending.</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {TEMPLATES.map(({ title, description, prompt, platform, icon: Icon, tone }) => (
                <button key={title} type="button" onClick={() => onUseTemplate(prompt, platform)} className="group flex items-start gap-4 rounded-2xl border border-border bg-card p-4 text-left transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-glow">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon className="size-4.5" /></span>
                  <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><span className="text-sm font-semibold">{title}</span><ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" /></span><span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{description}</span><span className="mt-3 inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground"><Blocks className="size-3" />{platform}</span></span>
                </button>
              ))}
            </div>
          </div>
          <ChatUsageSummary refreshKey={streaming} />
        </section>
      </div>
    </div>
  );
}
