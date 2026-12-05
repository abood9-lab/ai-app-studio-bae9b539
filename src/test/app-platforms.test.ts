import { describe, expect, it } from "vitest";
import {
  APP_PLATFORM_IDS,
  appPlatformSchema,
  getAppPlatform,
  inferAppPlatform,
  isAppPlatform,
  platformSystemPrompt,
} from "@/lib/app-platforms";
import { makeWorkspaceFile } from "@/lib/workspace-tools";

describe("application platforms", () => {
  it("supports web, Flutter, native mobile, desktop and general-purpose code", () => {
    expect(APP_PLATFORM_IDS).toEqual(["web", "flutter", "android", "ios", "desktop", "other"]);
  });

  it("validates platform values at the API boundary", () => {
    expect(appPlatformSchema.parse("flutter")).toBe("flutter");
    expect(appPlatformSchema.safeParse("playstation").success).toBe(false);
    expect(isAppPlatform("desktop")).toBe(true);
    expect(isAppPlatform("unknown")).toBe(false);
  });

  it("requires a real Dart project and Flutter verification commands", () => {
    const flutter = getAppPlatform("flutter");
    expect(flutter.requiredFiles).toEqual(
      expect.arrayContaining(["pubspec.yaml", "lib/main.dart", "test/widget_test.dart"]),
    );
    expect(flutter.verificationCommands).toEqual([
      "flutter pub get",
      "flutter analyze",
      "flutter test",
    ]);
    expect(platformSystemPrompt("flutter")).toContain("flutter create --platforms=android,ios .");
  });

  it("does not pretend Linux Daytona can compile an iOS app", () => {
    expect(getAppPlatform("ios").requiresMacOS).toBe(true);
    expect(platformSystemPrompt("ios")).toContain(
      "never claim an iOS simulator or xcodebuild run succeeded",
    );
  });

  it("infers a saved Electron project as desktop even with a web preview guide", () => {
    const files = Object.fromEntries(
      [
        makeWorkspaceFile("package.json", '{"devDependencies":{"electron":"^40.0.0"}}'),
        makeWorkspaceFile("index.html", "<h1>Desktop project guide</h1>"),
      ].map((file) => [file.path, file]),
    );
    expect(inferAppPlatform(files)).toBe("desktop");
  });

  it("infers Flutter when a saved Dart project is reopened", () => {
    const files = Object.fromEntries(
      [
        makeWorkspaceFile("pubspec.yaml", "name: demo"),
        makeWorkspaceFile("lib/main.dart", "void main() {}"),
      ].map((file) => [file.path, file]),
    );
    expect(inferAppPlatform(files)).toBe("flutter");
  });
});
