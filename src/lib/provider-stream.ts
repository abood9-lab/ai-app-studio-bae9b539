import type { ChatStreamEvent, WebSource } from "@/lib/chat-features";
import type { ProviderChunk } from "@/lib/provider-research";

/** Adapts provider SSE to the same research/text protocol used by the chat UI. */
export function providerStreamResponse(
  upstream: Response,
  parseChunk: (payload: unknown) => ProviderChunk,
  research: boolean,
): Response {
  const body = upstream.body;
  if (!body) return Response.json({ error: "Provider returned an empty response" }, { status: 502 });
  const reader = body.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const sources = new Map<string, WebSource>();
  const queries = new Set<string>();
  let searching = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const emit = (event: ChatStreamEvent) => {
        if (research) controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        else if (event.type === "text") controller.enqueue(encoder.encode(event.text));
      };
      const readLine = (line: string) => {
        if (!line.trim().startsWith("data:")) return;
        const data = line.trim().slice(5).trim();
        if (!data || data === "[DONE]") return;
        let payload: unknown;
        try { payload = JSON.parse(data); } catch { return; }
        if (payload && typeof payload === "object" && "error" in payload) {
          throw new Error("Provider could not complete the response");
        }
        const chunk = parseChunk(payload);
        if (chunk.searchStarted && !searching) {
          searching = true;
          emit({ type: "search", activity: { status: "searching", queries: chunk.queries } });
        }
        for (const query of chunk.queries) queries.add(query);
        if (chunk.text) emit({ type: "text", text: chunk.text });
        for (const source of chunk.sources) sources.set(source.url, source);
        if (chunk.sources.length) emit({ type: "sources", sources: [...sources.values()] });
      };
      let pending = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          pending += done ? decoder.decode() : decoder.decode(value, { stream: true });
          const lines = pending.split("\n");
          pending = lines.pop() ?? "";
          for (const line of lines) readLine(line);
          if (done) { if (pending) readLine(pending); break; }
        }
        if (searching) emit({ type: "search", activity: { status: "completed", queries: [...queries] } });
      } catch {
        if (research) emit({ type: "error", message: "Provider response interrupted. Please try again." });
        else controller.error(new Error("Provider response interrupted"));
      } finally {
        reader.releaseLock();
        if (research) controller.close();
        else { try { controller.close(); } catch { /* already errored */ } }
      }
    },
    cancel: () => reader.cancel(),
  });
  return new Response(stream, {
    headers: {
      "Content-Type": research ? "application/x-ndjson; charset=utf-8" : "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}