import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Film, Heart, Loader2, MessageCircle, MoreHorizontal, Send, Share2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { confirmDialog } from "@/components/AppDialogs";
import { Button } from "@/components/ui/button";
import { UserAvatar } from "@/components/community/UserAvatar";
import type { CommunityComment, CommunityPost } from "@/lib/community.functions";

export interface CommunityViewer {
  id: string;
  username: string;
  displayName: string;
  photoUrl: string;
}

interface CommunityPostCardProps {
  post: CommunityPost;
  viewer: CommunityViewer | null;
  initiallyLiked: boolean;
  reelLayout?: boolean;
}

function publishedDate(value: string) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(new Date(value));
}

export function CommunityPostCard({ post, viewer, initiallyLiked, reelLayout = false }: CommunityPostCardProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [liked, setLiked] = useState(initiallyLiked);
  const [likeCount, setLikeCount] = useState(post.like_count);
  const [commentCount, setCommentCount] = useState(post.comment_count);
  const [likePending, setLikePending] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [commentBody, setCommentBody] = useState("");
  const [commentPending, setCommentPending] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => setLiked(initiallyLiked), [initiallyLiked]);
  useEffect(() => setLikeCount(post.like_count), [post.like_count]);
  useEffect(() => setCommentCount(post.comment_count), [post.comment_count]);

  const commentsQuery = useQuery({
    queryKey: ["community", "comments", post.id],
    enabled: showComments,
    queryFn: async (): Promise<CommunityComment[]> => {
      const { data, error } = await supabase.rpc("list_community_comments", { p_post_id: post.id });
      if (error) throw error;
      return data ?? [];
    },
  });

  const requireAccount = () => {
    if (viewer) return true;
    toast.info("Sign in to join the conversation");
    void navigate({ to: "/auth", search: { mode: "signin" } });
    return false;
  };

  const toggleLike = async () => {
    if (!requireAccount() || !viewer || likePending) return;
    const nextLiked = !liked;
    setLikePending(true);
    setLiked(nextLiked);
    setLikeCount((count) => Math.max(0, count + (nextLiked ? 1 : -1)));
    const result = nextLiked
      ? await supabase.from("community_likes").insert({ post_id: post.id, user_id: viewer.id })
      : await supabase.from("community_likes").delete().eq("post_id", post.id).eq("user_id", viewer.id);
    if (result.error) {
      setLiked(!nextLiked);
      setLikeCount((count) => Math.max(0, count + (nextLiked ? -1 : 1)));
      toast.error("Could not update your like");
    } else {
      void queryClient.invalidateQueries({ queryKey: ["community", "likes", viewer.id] });
    }
    setLikePending(false);
  };

  const addComment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!requireAccount() || !viewer || !commentBody.trim()) return;
    setCommentPending(true);
    const { error } = await supabase.from("community_comments").insert({
      post_id: post.id,
      author_id: viewer.id,
      body: commentBody.trim(),
    });
    if (error) toast.error("Could not publish your comment");
    else {
      setCommentBody("");
      setCommentCount((count) => count + 1);
      await commentsQuery.refetch();
    }
    setCommentPending(false);
  };

  const deleteComment = async (comment: CommunityComment) => {
    if (!viewer || comment.author_id !== viewer.id) return;
    const { error } = await supabase.from("community_comments").delete().eq("id", comment.id).eq("author_id", viewer.id);
    if (error) toast.error("Could not delete this comment");
    else {
      setCommentCount((count) => Math.max(0, count - 1));
      await commentsQuery.refetch();
    }
  };

  const share = async () => {
    const url = `${window.location.origin}/community?post=${encodeURIComponent(post.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Post link copied");
    } catch {
      toast.error("Could not copy the link");
    }
  };

  const removePost = async () => {
    if (!viewer || viewer.id !== post.author_id) return;
    const accepted = await confirmDialog({
      title: post.kind === "reel" ? "Delete this reel?" : "Delete this post?",
      description: "This also removes its likes and comments. This cannot be undone.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!accepted) return;
    setDeleting(true);
    const { error } = await supabase.from("community_posts").delete().eq("id", post.id).eq("author_id", viewer.id);
    if (error) {
      toast.error("Could not delete this publication");
      setDeleting(false);
      return;
    }
    if (post.media_path) await supabase.storage.from("community-media").remove([post.media_path]);
    toast.success(post.kind === "reel" ? "Reel deleted" : "Post deleted");
    await queryClient.invalidateQueries({ queryKey: ["community", "feed"] });
    setDeleting(false);
  };

  const authorName = post.author_display_name || post.author_username;
  const comments = commentsQuery.data ?? [];

  return (
    <article id={`community-post-${post.id}`} className={`scroll-mt-24 overflow-hidden border border-border bg-card ${reelLayout ? "rounded-[2rem] shadow-elevated" : "rounded-3xl"}`}>
      <div className="flex items-center gap-3 px-4 py-4 sm:px-5">
        <Link to="/u/$username" params={{ username: post.author_username }} aria-label={`View ${authorName}'s profile`}>
          <UserAvatar name={authorName} photoUrl={post.author_photo_url} className="size-11 rounded-full text-sm" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link to="/u/$username" params={{ username: post.author_username }} className="block truncate text-sm font-semibold hover:text-primary" dir="auto">{authorName}</Link>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <span>@{post.author_username}</span><span aria-hidden>·</span><time dateTime={post.created_at}>{publishedDate(post.created_at)}</time>
            {post.kind === "reel" && <><span aria-hidden>·</span><Film className="size-3" /><span>Reel</span></>}
          </p>
        </div>
        {viewer?.id === post.author_id && (
          <Button type="button" variant="ghost" size="icon" aria-label={post.kind === "reel" ? "Delete reel" : "Delete post"} disabled={deleting} onClick={() => void removePost()} className="text-muted-foreground hover:text-destructive">
            {deleting ? <Loader2 className="animate-spin" /> : <MoreHorizontal />}
          </Button>
        )}
      </div>

      {post.body && <p dir="auto" className="whitespace-pre-wrap break-words px-4 pb-4 text-sm leading-6 text-foreground/90 sm:px-5">{post.body}</p>}

      {post.media_url && post.media_type?.startsWith("image/") && (
        <img src={post.media_url} alt={post.body ? `Image shared by ${authorName}` : `Post by ${authorName}`} loading="lazy" className="max-h-[42rem] w-full border-y border-border bg-secondary object-contain" />
      )}
      {post.media_url && post.media_type?.startsWith("video/") && (
        <div className={reelLayout ? "bg-terminal" : "border-y border-border bg-terminal"}>
          <video src={post.media_url} controls playsInline preload="metadata" className={reelLayout ? "mx-auto aspect-[9/14] max-h-[72vh] w-full object-contain" : "max-h-[42rem] w-full object-contain"} />
        </div>
      )}
      {post.kind === "reel" && !post.media_url && <div className="flex aspect-[9/14] items-center justify-center bg-secondary text-sm text-muted-foreground">This video is unavailable</div>}

      <div className="px-3 py-2 sm:px-4">
        <div className="flex items-center gap-1">
          <Button type="button" variant="ghost" size="sm" aria-label={liked ? "Unlike post" : "Like post"} aria-pressed={liked} disabled={likePending} onClick={() => void toggleLike()} className={liked ? "text-destructive" : "text-muted-foreground"}>
            <Heart className={liked ? "fill-current" : ""} /><span>{likeCount}</span>
          </Button>
          <Button type="button" variant="ghost" size="sm" aria-label="Show comments" aria-expanded={showComments} onClick={() => setShowComments((value) => !value)} className="text-muted-foreground">
            <MessageCircle /><span>{commentCount}</span>
          </Button>
          <Button type="button" variant="ghost" size="sm" aria-label="Copy post link" onClick={() => void share()} className="ml-auto text-muted-foreground"><Share2 /><span className="hidden sm:inline">Share</span></Button>
        </div>

        {showComments && (
          <div className="mt-2 border-t border-border px-1 pb-2 pt-4">
            {commentsQuery.isLoading ? (
              <div className="flex justify-center py-5"><Loader2 className="size-5 animate-spin text-primary" /></div>
            ) : commentsQuery.isError ? (
              <p className="py-3 text-center text-xs text-destructive">Comments could not load. Close and try again.</p>
            ) : comments.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">No comments yet. Start the conversation.</p>
            ) : (
              <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
                {comments.map((comment) => {
                  const commentAuthor = comment.author_display_name || comment.author_username;
                  return (
                    <div key={comment.id} className="group flex items-start gap-2.5">
                      <UserAvatar name={commentAuthor} photoUrl={comment.author_photo_url} className="size-8 rounded-full text-[10px]" />
                      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-sm bg-secondary px-3 py-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <Link to="/u/$username" params={{ username: comment.author_username }} className="truncate text-xs font-semibold hover:text-primary" dir="auto">{commentAuthor}</Link>
                          {viewer?.id === comment.author_id && <button type="button" aria-label="Delete comment" onClick={() => void deleteComment(comment)} className="text-muted-foreground opacity-60 hover:text-destructive group-hover:opacity-100"><Trash2 className="size-3" /></button>}
                        </div>
                        <p dir="auto" className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-foreground/85">{comment.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {viewer ? (
              <form onSubmit={(event) => void addComment(event)} className="mt-4 flex items-center gap-2">
                <UserAvatar name={viewer.displayName} photoUrl={viewer.photoUrl} className="size-8 rounded-full text-[10px]" />
                <input aria-label="Write a comment" dir="auto" value={commentBody} onChange={(event) => setCommentBody(event.target.value)} maxLength={500} placeholder="Write a comment…" className="h-9 min-w-0 flex-1 rounded-full border border-border bg-background px-3 text-xs outline-none focus:border-primary" />
                <Button type="submit" size="icon" variant="ghost" aria-label="Publish comment" disabled={commentPending || !commentBody.trim()} className="rounded-full text-primary">
                  {commentPending ? <Loader2 className="animate-spin" /> : <Send />}
                </Button>
              </form>
            ) : (
              <Link to="/auth" search={{ mode: "signin" }} className="mt-4 block rounded-xl bg-secondary py-2.5 text-center text-xs font-medium text-primary hover:bg-secondary/70">Sign in to comment</Link>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
