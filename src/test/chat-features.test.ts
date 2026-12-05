import { describe, expect, it } from "vitest";
import { chatStreamDecoder, ownsImagePath, safeWebSource, imageError, type ChatStreamEvent } from "@/lib/chat-features";

describe("private chat images", () => {
  it("only accepts the caller's flat image paths", () => {
    expect(ownsImagePath("alice/photo.png", "alice")).toBe(true);
    expect(ownsImagePath("bob/photo.png", "alice")).toBe(false);
    expect(ownsImagePath("alice/../bob/photo.png", "alice")).toBe(false);
  });
  it("rejects unsupported files and oversized images", () => {
    expect(imageError({ type: "image/png", size: 5 * 1024 * 1024 })).toBeNull();
    expect(imageError({ type: "image/png", size: 5 * 1024 * 1024 + 1 })).not.toBeNull();
    expect(imageError({ type: "image/svg+xml", size: 100 })).not.toBeNull();
  });
});
describe("research stream", () => {
  it("keeps sources separate from text across split network chunks", () => {
    const events: ChatStreamEvent[] = [];
    const decode = chatStreamDecoder((event) => events.push(event));
    decode('{"type":"search","activity":{"status":"search');
    decode('ing","queries":[]}}\n{"type":"text","text":"hello"}\n');
    decode('{"type":"sources","sources":[{"url":"https://example.org/","title":"Example"}]}', true);
    expect(events).toEqual([
      { type: "search", activity: { status: "searching", queries: [] } },
      { type: "text", text: "hello" },
      { type: "sources", sources: [{ url: "https://example.org/", title: "Example" }] },
    ]);
  });
  it("rejects executable source URLs", () => {
    expect(safeWebSource("javascript:alert(1)")).toBeNull();
    expect(safeWebSource("https://example.org", "Example")).toEqual({ url: "https://example.org/", title: "Example" });
  });
});