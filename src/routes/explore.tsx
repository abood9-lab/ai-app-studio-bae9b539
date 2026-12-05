import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowUpRight, Briefcase, Film, FolderKanban, Heart, MapPin, MessageCircle, Search, Sparkles, TrendingUp, Users, X } from "lucide-react";
import { getCommunityFeed, searchCommunity, type PublicProfile } from "@/lib/community.functions";
import { CommunityHeader } from "@/components/community/CommunityHeader";
import { UserAvatar } from "@/components/community/UserAvatar";
import { StartMessageButton } from "@/components/messages/StartMessageButton";

type SortKey = "projects" | "newest" | "name";

const communityQuery = (query: string) => queryOptions({
  queryKey: ["community", "profiles", query],
  queryFn: () => searchCommunity({ data: { query } }),
  staleTime: 30_000,
});

const trendingQuery = queryOptions({
  queryKey: ["community", "feed", "latest"],
  queryFn: () => getCommunityFeed({ data: {} }),
  staleTime: 15_000,
});

export const Route = createFileRoute("/explore")({
  validateSearch: (search: Record<string, unknown>): { q: string; skill?: string; sort?: SortKey } => ({
    q: typeof search["q"] === "string" ? search["q"].slice(0, 100) : "",
    ...(typeof search["skill"] === "string" && search["skill"] ? { skill: search["skill"].slice(0, 40) } : {}),
    ...(search["sort"] === "newest" || search["sort"] === "name" ? { sort: search["sort"] } : {}),
  }),
  loaderDeps: ({ search }) => ({ query: search.q }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(communityQuery(deps.query)),
  head: () => ({
    meta: [
      { title: "Explore builders — Whiterchat" },
      { name: "description", content: "Search Whiterchat builders by name or skill, discover trending posts, and message the people behind the projects." },
      { property: "og:title", content: "Explore builders — Whiterchat" },
      { property: "og:description", content: "Search builders, see trending posts and explore published apps on Whiterchat." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ExplorePage,
});

function sortProfiles(list: PublicProfile[], sort: SortKey) {
  const copy = [...list];
  if (sort === "newest") copy.sort((a, b) => b.created_at.localeCompare(a.created_at));
  else if (sort === "name") copy.sort((a, b) => (a.display_name || a.username).localeCompare(b.display_name || b.username));
  else copy.sort((a, b) => Number(b.public_projects) - Number(a.public_projects));
  return copy;
}

function ExplorePage() {
  const { q, skill, sort = "projects" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [query, setQuery] = useState(q);
  const { data: profiles } = useSuspenseQuery(communityQuery(q));
  const { data: feed = [] } = useQuery(trendingQuery);

  useEffect(() => setQuery(q), [q]);

  const topSkills = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of profiles) for (const tag of p.skills_tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([tag]) => tag);
  }, [profiles]);

  const visible = useMemo(() => {
    const filtered = skill ? profiles.filter((p) => p.skills_tags.some((t) => t.toLowerCase() === skill.toLowerCase())) : profiles;
    return sortProfiles(filtered, sort);
  }, [profiles, skill, sort]);

  const trending = useMemo(
    () => [...feed].sort((a, b) => Number(b.like_count) + Number(b.comment_count) - (Number(a.like_count) + Number(a.comment_count))).slice(0, 4),
    [feed],
  );

  const totalProjects = profiles.reduce((sum, p) => sum + Number(p.public_projects), 0);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <CommunityHeader />
      <main>
        <section className="app-backdrop relative overflow-hidden px-5 pb-12 pt-16 text-center sm:pt-20">
          <div aria-hidden className="hero-aurora pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3 py-1 text-xs text-muted-foreground"><Users className="size-3.5 text-primary" />The Whiterchat community</span>
            <h1 className="mt-5 text-4xl font-bold tracking-tighter sm:text-6xl">Find builders.<br /><span className="text-gradient">See what they're shipping.</span></h1>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">Search by name, username, role, or skill. Open a profile, explore published projects, or send a private message.</p>
            <form
              onSubmit={(e) => { e.preventDefault(); void navigate({ search: (prev) => ({ ...prev, q: query.trim() }) }); }}
              className="prompt-shell mx-auto mt-8 flex max-w-2xl items-center gap-3 rounded-2xl p-2 pl-4"
            >
              <Search className="size-5 shrink-0 text-muted-foreground" />
              <input name="q" aria-label="Search users" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Try a name, @username, developer, or React…" className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground/70" />
              <button type="submit" className="send-orb inline-flex h-11 shrink-0 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-primary-foreground"><Search className="size-4" /><span className="hidden sm:inline">Search</span></button>
            </form>
            <dl className="mx-auto mt-8 grid max-w-md grid-cols-3 gap-3">
              {[{ label: "Builders", value: profiles.length }, { label: "Public projects", value: totalProjects }, { label: "Recent posts", value: feed.length }].map((s) => (
                <div key={s.label} className="rounded-2xl border border-border bg-card/70 px-3 py-3 backdrop-blur">
                  <dt className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.label}</dt>
                  <dd className="mt-1 text-xl font-bold tabular-nums">{s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {trending.length > 0 && !q && (
          <section className="mx-auto max-w-6xl px-5 pt-10">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 font-mono text-xs text-primary"><TrendingUp className="size-3.5" />trending now</p>
                <h2 className="mt-1 text-xl font-semibold tracking-tight">Popular in the community</h2>
              </div>
              <Link to="/community" search={{ tab: "posts" }} className="text-xs font-medium text-primary hover:underline">Open the feed</Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {trending.map((post) => (
                <Link key={post.id} to="/community" search={{ tab: post.kind === "reel" ? "reels" : "posts", post: post.id }} className="bento-card group flex flex-col overflow-hidden">
                  <div className="relative aspect-[4/3] bg-secondary">
                    {post.media_url && post.media_type?.startsWith("image/") ? (
                      <img src={post.media_url} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    ) : post.kind === "reel" ? (
                      <span className="absolute inset-0 flex items-center justify-center text-primary"><Film className="size-8" /></span>
                    ) : (
                      <p dir="auto" className="absolute inset-0 line-clamp-5 p-4 text-sm leading-6 text-foreground/85">{post.body}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 p-3">
                    <UserAvatar name={post.author_display_name || post.author_username} photoUrl={post.author_photo_url} className="size-7 rounded-full text-[10px]" />
                    <span dir="auto" className="min-w-0 flex-1 truncate text-xs font-medium">{post.author_display_name || post.author_username}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><Heart className="size-3" />{post.like_count}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground"><MessageCircle className="size-3" />{post.comment_count}</span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section className="mx-auto max-w-6xl px-5 pb-24 pt-10">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-mono text-xs text-primary">// builders</p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight">{q ? `Results for “${q}”` : "People to discover"}</h2>
            </div>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="explore-sort">Sort builders</label>
              <select
                id="explore-sort"
                value={sort}
                onChange={(e) => { const v = e.target.value as SortKey; void navigate({ search: { q, ...(skill ? { skill } : {}), ...(v !== "projects" ? { sort: v } : {}) } }); }}
                className="h-9 rounded-xl border border-border bg-card px-3 text-xs"
              >
                <option value="projects">Most projects</option>
                <option value="newest">Newest members</option>
                <option value="name">Name A–Z</option>
              </select>
              <span className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground">{visible.length} {visible.length === 1 ? "profile" : "profiles"}</span>
            </div>
          </div>

          {topSkills.length > 0 && (
            <div className="thin-scroll -mx-5 mb-6 flex gap-2 overflow-x-auto px-5 pb-1">
              <Link to="/explore" search={{ q, ...(sort !== "projects" ? { sort } : {}) }} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${!skill ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}>All skills</Link>
              {topSkills.map((tag) => (
                <Link key={tag} to="/explore" search={{ q, skill: tag, ...(sort !== "projects" ? { sort } : {}) }} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${skill?.toLowerCase() === tag.toLowerCase() ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground"}`}>{tag}</Link>
              ))}
            </div>
          )}

          {visible.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border bg-card/40 px-6 py-16 text-center">
              <Sparkles className="mx-auto size-7 text-primary" />
              <h3 className="mt-4 text-lg font-semibold">No builders found</h3>
              <p className="mt-2 text-sm text-muted-foreground">Try a shorter name, another skill, or search without the @ symbol.</p>
              {(q || skill) && <Link to="/explore" search={{ q: "" }} className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"><X className="size-4" />Clear filters</Link>}
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((profile) => <BuilderCard key={profile.id} profile={profile} />)}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function BuilderCard({ profile }: { profile: PublicProfile }) {
  const name = profile.display_name || profile.username;
  return (
    <article className="bento-card group relative flex min-h-64 flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <UserAvatar name={name} photoUrl={profile.photo_url} className="size-16 rounded-2xl" />
        <ArrowUpRight className="size-4 text-muted-foreground transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
      <h3 dir="auto" className="mt-4 truncate text-lg font-semibold tracking-tight">
        <Link to="/u/$username" params={{ username: profile.username }} className="after:absolute after:inset-0">{name}</Link>
      </h3>
      <p className="truncate text-xs text-primary">@{profile.username}</p>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {profile.job_title && <span dir="auto" className="inline-flex min-w-0 items-center gap-1.5"><Briefcase className="size-3.5 shrink-0" /><span className="truncate">{profile.job_title}</span></span>}
        {profile.location && <span dir="auto" className="inline-flex min-w-0 items-center gap-1.5"><MapPin className="size-3.5 shrink-0" /><span className="truncate">{profile.location}</span></span>}
      </div>
      <p dir="auto" className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted-foreground">{profile.bio || "Building something new with Whiterchat."}</p>
      <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
        {profile.skills_tags.slice(0, 3).map((s) => <span key={s} className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-medium text-primary">{s}</span>)}
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
        <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><FolderKanban className="size-3.5" />{profile.public_projects} public</span>
        <StartMessageButton userId={profile.id} size="sm" className="relative z-10 rounded-lg" />
      </div>
    </article>
  );
}
