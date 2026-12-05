import { Link } from "@tanstack/react-router";
import { ArrowRight, Gem, MessageSquare, Newspaper, Users } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useAuth } from "@/hooks/use-auth";
import { useUnreadCount } from "@/hooks/use-unread-messages";

const navLink =
  "relative inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground data-[status=active]:bg-secondary data-[status=active]:text-foreground";

export function CommunityHeader() {
  const { user } = useAuth();
  const unread = useUnreadCount(user?.id);

  return (
    <header className="sticky top-0 z-40 shrink-0 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
        <Link to="/" aria-label="Whiterchat home"><BrandLogo /></Link>
        <nav className="flex items-center gap-1 sm:gap-2" aria-label="Community navigation">
          <Link to="/community" search={{ tab: "posts" }} className={navLink}>
            <Newspaper className="size-4" /> <span className="hidden sm:inline">Community</span>
          </Link>
          <Link to="/explore" search={{ q: "" }} className={navLink}>
            <Users className="size-4" /> <span className="hidden sm:inline">Explore</span>
          </Link>
          <Link to="/messages" search={{}} className={navLink} aria-label={unread ? `Messages, ${unread} unread` : "Messages"}>
            <MessageSquare className="size-4" /> <span className="hidden sm:inline">Messages</span>
            {unread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-primary-foreground">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Link>
          <Link to="/pricing" className={navLink}>
            <Gem className="size-4" /> <span className="hidden sm:inline">Pricing</span>
          </Link>
          <Link
            to="/chat"
            search={{}}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground shadow-glow transition-colors hover:bg-primary/90"
          >
            <span className="hidden sm:inline">Start building</span><span className="sm:hidden">Build</span> <ArrowRight className="size-3.5" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
