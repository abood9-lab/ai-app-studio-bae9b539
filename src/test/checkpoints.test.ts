import { describe, expect, it } from "vitest";
import { diffFiles, lineStats } from "@/lib/checkpoints";

describe("checkpoint comparison", () => {
  it("lists added, removed and changed files", () => {
    const diff = diffFiles(
      { "a.ts": "1", "b.ts": "2", "c.ts": "3" },
      { "a.ts": "1", "b.ts": "changed", "d.ts": "new" },
    );
    expect(diff).toEqual({ added: ["d.ts"], removed: ["c.ts"], changed: ["b.ts"] });
  });
  it("counts added and removed lines", () => {
    expect(lineStats("a\nb\nc", "a\nx\nc\ny")).toEqual({ added: 2, removed: 1 });
  });
});
