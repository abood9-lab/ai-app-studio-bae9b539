import { describe, expect, it } from "vitest";
import { cleanMessageBody, DM_MAX_LENGTH } from "@/lib/messages";

describe("cleanMessageBody", () => {
  it("rejects empty or whitespace-only messages", () => {
    expect(cleanMessageBody("   ")).toBeNull();
  });
  it("trims surrounding whitespace", () => {
    expect(cleanMessageBody("  hello  ")).toBe("hello");
  });
  it("rejects messages over the length limit", () => {
    expect(cleanMessageBody("a".repeat(DM_MAX_LENGTH + 1))).toBeNull();
    expect(cleanMessageBody("a".repeat(DM_MAX_LENGTH))).not.toBeNull();
  });
});
