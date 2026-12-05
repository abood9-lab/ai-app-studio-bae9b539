import { describe, expect, it } from "vitest";
import { COMMUNITY_IMAGE_MAX_BYTES, COMMUNITY_VIDEO_MAX_BYTES, projectPublication, safeExternalUrl, validateCommunityUpload } from "@/lib/community";

describe("community privacy", () => {
  it("publishes only with an explicit public choice and records the publication time", () => {
    expect(projectPublication(true, "  Portfolio  ", "2026-11-28T18:00:00.000Z")).toEqual({
      visibility: "public",
      description: "Portfolio",
      published_at: "2026-11-28T18:00:00.000Z",
    });
  });

  it("removes the publication date when a project becomes private", () => {
    expect(projectPublication(false, "Portfolio", "2026-11-28T18:00:00.000Z")).toEqual({
      visibility: "private",
      description: "Portfolio",
      published_at: null,
    });
  });

  it("allows only web links on public profiles", () => {
    expect(safeExternalUrl("https://example.com/work")).toBe("https://example.com/work");
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
  });

  it("requires text or an image for a post", () => {
    expect(validateCommunityUpload("post", "", null)).toBe("Write something or choose an image.");
    expect(validateCommunityUpload("post", "Shipping my app", null)).toBeNull();
    expect(validateCommunityUpload("post", "", { type: "image/png", size: 1024 })).toBeNull();
  });

  it("requires a video no larger than 50 MB for a reel", () => {
    expect(validateCommunityUpload("reel", "My demo", null)).toBe("Choose a video for your reel.");
    expect(validateCommunityUpload("reel", "My demo", { type: "image/png", size: 1024 })).toBe("Reels accept video files only.");
    expect(validateCommunityUpload("reel", "My demo", { type: "video/mp4", size: COMMUNITY_VIDEO_MAX_BYTES + 1 })).toBe("Videos must be 50 MB or smaller.");
    expect(validateCommunityUpload("reel", "My demo", { type: "video/mp4", size: COMMUNITY_VIDEO_MAX_BYTES })).toBeNull();
  });

  it("limits post images to images no larger than 10 MB", () => {
    expect(validateCommunityUpload("post", "Demo", { type: "video/mp4", size: 1024 })).toBe("Posts accept image files only.");
    expect(validateCommunityUpload("post", "Demo", { type: "image/png", size: COMMUNITY_IMAGE_MAX_BYTES + 1 })).toBe("Images must be 10 MB or smaller.");
  });
});
