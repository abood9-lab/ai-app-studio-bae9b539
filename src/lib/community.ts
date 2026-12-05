import { inferLanguage } from "@/lib/artifact-parser";
import type { PublicProjectFile } from "@/lib/community.functions";
import type { WorkspaceFile } from "@/lib/types";

export function projectPublication(isPublic: boolean, description: string, now: string) {
  return {
    visibility: isPublic ? "public" : "private",
    description: description.trim().slice(0, 200),
    published_at: isPublic ? now : null,
  };
}

export function safeExternalUrl(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export const COMMUNITY_IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const COMMUNITY_VIDEO_MAX_BYTES = 50 * 1024 * 1024;

export function validateCommunityUpload(
  kind: "post" | "reel",
  body: string,
  file: { type: string; size: number } | null,
): string | null {
  if (!body.trim() && !file) return kind === "reel" ? "Choose a video for your reel." : "Write something or choose an image.";
  if (kind === "reel" && !file) return "Choose a video for your reel.";
  if (!file) return null;
  if (kind === "reel" && !file.type.startsWith("video/")) return "Reels accept video files only.";
  if (kind === "post" && !file.type.startsWith("image/")) return "Posts accept image files only.";
  const limit = kind === "reel" ? COMMUNITY_VIDEO_MAX_BYTES : COMMUNITY_IMAGE_MAX_BYTES;
  if (file.size > limit) return kind === "reel" ? "Videos must be 50 MB or smaller." : "Images must be 10 MB or smaller.";
  return null;
}

export function communityFiles(rows: PublicProjectFile[]): Record<string, WorkspaceFile> {
  return Object.fromEntries(
    rows.map((row) => [
      row.relative_path,
      {
        path: row.relative_path,
        content: row.content,
        language: inferLanguage(row.relative_path),
      },
    ]),
  );
}
