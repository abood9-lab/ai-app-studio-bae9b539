import { describe, expect, it } from "vitest";
import { geminiResearchTools, openRouterResearchTools, readGeminiChunk, readOpenRouterChunk } from "@/lib/provider-research";
import { providerStreamResponse } from "@/lib/provider-stream";

describe("provider research", () => {
  it("enables Google's search tool only in research responses", () => {
    expect(geminiResearchTools(true)).toEqual([{ google_search: {} }]);
    expect(geminiResearchTools(false)).toEqual([]);
  });
  it("enables OpenRouter's server search tool", () => {
    expect(openRouterResearchTools(true)).toEqual([{ type: "openrouter:web_search" }]);
    expect(openRouterResearchTools(false)).toEqual([]);
  });
  it("keeps text and real Google sources separate across split SSE chunks", async () => {
    const payload = JSON.stringify({ candidates: [{ content: { parts: [{ text: '<boltArtifact id="app">' }] }, groundingMetadata: { webSearchQueries: ["React docs"], groundingChunks: [{ web: { uri: "https://react.dev", title: "React" } }] } }] });
    const bytes = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(bytes.encode("data: " + payload.slice(0, 30))); c.enqueue(bytes.encode(payload.slice(30))); c.close(); } });
    const response = providerStreamResponse(new Response(body), readGeminiChunk, true);
    const events = (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
    expect(events).toContainEqual({ type: "text", text: '<boltArtifact id="app">' });
    expect(events).toContainEqual({ type: "sources", sources: [{ url: "https://react.dev/", title: "React" }] });
    expect(events.at(-1)).toEqual({ type: "search", activity: { status: "completed", queries: ["React docs"] } });
  });
  it("surfaces provider failure instead of pretending generation succeeded", async () => {
    const response = providerStreamResponse(new Response('data: {"error":{"message":"no credits"}}\n'), readOpenRouterChunk, true);
    expect(await response.text()).toContain('"type":"error"');
  });
  it("preserves plain text for discovery questions", async () => {
    const response = providerStreamResponse(new Response('data: {"choices":[{"delta":{"content":"hello"}}]}'), readOpenRouterChunk, false);
    expect(await response.text()).toBe("hello");
  });
});