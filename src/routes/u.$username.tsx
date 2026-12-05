import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Briefcase, Calendar, FolderOpen, Github, Globe, MapPin, Users } from "lucide-react";
import { getCommunityProfile } from "@/lib/community.functions";
import { safeExternalUrl } from "@/lib/community";
import { CommunityHeader } from "@/components/community/CommunityHeader";
import { UserAvatar } from "@/components/community/UserAvatar";
import { StartMessageButton } from "@/components/messages/StartMessageButton";
import { PublicProjectCard } from "@/components/community/PublicProjectCard";

const profileQuery = (username: string) => queryOptions({
  queryKey: ["community", "profile", username.toLowerCase()],
  queryFn: () => getCommunityProfile({ data: { username } }),
  staleTime: 30_000,
});

export const Route = createFileRoute("/u/$username")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(profileQuery(params.username)),
  head: ({ loaderData }) => {
    const profile = loaderData?.profile;
    const title = profile ? `${profile.display_name || profile.username} (@${profile.username}) — Whiterchat` : "Profile not found — Whiterchat";
    const description = profile?.bio || (profile ? `Explore ${profile.display_name || profile.username}'s public projects on Whiterchat.` : "This Whiterchat profile could not be found.");
    const image = profile?.cover_url.startsWith("https://") ? profile.cover_url : null;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(image ? [{ property: "og:image", content: image }, { name: "twitter:image", content: image }] : []),
      ],
    };
  },
  component: PublicProfilePage,
});

function PublicProfilePage() {
  const { username } = Route.useParams();
  const { data } = useSuspenseQuery(profileQuery(username));

  if (!data) {
    return (
      <div className="min-h-screen bg-background text-foreground"><CommunityHeader /><main className="mx-auto max-w-xl px-5 py-24 text-center"><Users className="mx-auto size-10 text-primary" /><h1 className="mt-5 text-3xl font-bold tracking-tight">Profile not found</h1><p className="mt-3 text-muted-foreground">This username does not exist or may have changed.</p><Link to="/explore" search={{ q: "" }} className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"><ArrowLeft className="size-4" />Back to Explore</Link></main></div>
    );
  }

  const { profile, projects } = data;
  const name = profile.display_name || profile.username;
  const website = safeExternalUrl(profile.website);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <CommunityHeader />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6 sm:px-5">
        <Link to="/explore" search={{ q: "" }} className="mb-5 inline-flex items-center gap-2 text-xs font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="size-3.5" />Explore builders</Link>
        <section className="overflow-hidden rounded-3xl border border-border bg-card shadow-elevated">
          <div className="profile-cover relative h-44 sm:h-60">
            {profile.cover_url && <img src={profile.cover_url} alt="" className="absolute inset-0 size-full object-cover" />}
            <div className="absolute inset-0 bg-linear-to-t from-card/80 via-transparent to-transparent" />
          </div>
          <div className="relative px-5 pb-7 sm:px-8">
            <div className="-mt-16 flex flex-col gap-4 sm:-mt-20 sm:flex-row sm:items-end sm:justify-between">
              <UserAvatar name={name} photoUrl={profile.photo_url} className="size-32 rounded-3xl border-4 border-card text-3xl shadow-xl sm:size-36" />
              <div className="flex flex-wrap items-center gap-2"><div className="flex items-center gap-2 rounded-full border border-border bg-background/80 px-3 py-1.5 text-xs text-muted-foreground backdrop-blur"><FolderOpen className="size-3.5 text-primary" />{profile.public_projects} public {profile.public_projects === 1 ? "project" : "projects"}</div><StartMessageButton userId={profile.id} className="rounded-xl" /></div>
            </div>
            <h1 dir="auto" className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">{name}</h1>
            <p className="mt-1 text-sm text-primary">@{profile.username}</p>
            {profile.job_title && <p dir="auto" className="mt-3 inline-flex items-center gap-2 text-sm text-muted-foreground"><Briefcase className="size-4" />{profile.job_title}</p>}
            {profile.bio && <p dir="auto" className="mt-4 max-w-3xl text-sm leading-7 text-foreground/85">{profile.bio}</p>}
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
              {profile.location && <span className="inline-flex items-center gap-1.5"><MapPin className="size-3.5" />{profile.location}</span>}
              {website && <a href={website} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-primary hover:underline"><Globe className="size-3.5" />{website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</a>}
              {profile.github_username && <a href={`https://github.com/${encodeURIComponent(profile.github_username)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 hover:text-foreground"><Github className="size-3.5" />{profile.github_username}</a>}
              <span className="inline-flex items-center gap-1.5"><Calendar className="size-3.5" />Joined {new Date(profile.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span>
            </div>
            {profile.skills_tags.length > 0 && <div className="mt-6 flex flex-wrap gap-2">{profile.skills_tags.map((skill) => <span key={skill} className="rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{skill}</span>)}</div>}
          </div>
        </section>

        <section className="mt-10">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div><p className="font-mono text-xs text-primary">// published work</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Projects by {name}</h2></div>
            <span className="text-xs text-muted-foreground">{projects.length} visible</span>
          </div>
          {projects.length ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{projects.map((project) => <PublicProjectCard key={project.id} project={project} />)}</div>
          ) : (
            <div className="rounded-3xl border border-dashed border-border bg-card/40 px-6 py-14 text-center"><FolderOpen className="mx-auto size-7 text-muted-foreground" /><h3 className="mt-4 font-semibold">No public projects yet</h3><p className="mt-2 text-sm text-muted-foreground">Private projects stay visible only to their owner.</p></div>
          )}
        </section>
      </main>
    </div>
  );
}
