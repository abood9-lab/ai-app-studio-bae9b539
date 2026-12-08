import { describe, expect, it } from "vitest";
import { isTrustedDaytonaHost } from "@/lib/daytona.server";

describe("Daytona toolbox address check", () => {
  it("accepts Daytona's US and European proxy domains", () => {
    expect(isTrustedDaytonaHost("2280-abc.daytonaproxy01.net")).toBe(true);
    expect(isTrustedDaytonaHost("2280-abc.daytonaproxy01.eu")).toBe(true);
    expect(isTrustedDaytonaHost("app.daytona.io")).toBe(true);
  });

  it("rejects look-alike domains", () => {
    expect(isTrustedDaytonaHost("daytonaproxy01.eu.evil.com")).toBe(false);
    expect(isTrustedDaytonaHost("evildaytonaproxy01.eu")).toBe(false);
    expect(isTrustedDaytonaHost("daytonaproxy01.com")).toBe(false);
  });
});
