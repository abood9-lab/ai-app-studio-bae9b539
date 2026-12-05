import { describe, expect, it } from "vitest";
import {
  BUILD_WORKFLOW_PATH,
  planNativeBuild,
  statusFromRun,
  wantsNativeBuild,
} from "@/lib/native-builds";
import { platformSystemPrompt } from "@/lib/app-platforms";
import { visibleAssistantText } from "@/lib/workspace-protocol";

const workflowOf = (plan: ReturnType<typeof planNativeBuild>) => {
  if (!plan.ok) throw new Error(plan.reason);
  return plan.files.find((file) => file.path === BUILD_WORKFLOW_PATH)?.content ?? "";
};

describe("installable builds", () => {
  it("builds an APK for a native Android project", () => {
    const workflow = workflowOf(
      planNativeBuild("android", ["settings.gradle.kts", "app/src/main/AndroidManifest.xml"]),
    );
    expect(workflow).toContain("assembleDebug");
    expect(workflow).toContain("name: android-apk");
  });

  it("builds an APK for a Flutter project", () => {
    const plan = planNativeBuild("flutter", ["pubspec.yaml", "lib/main.dart"]);
    expect(workflowOf(plan)).toContain("name: android-apk");
    expect(plan.ok && plan.files.map((f) => f.path)).toContain(".github/codzer/flutter-build.sh");
  });

  it("builds Windows, macOS and Linux installers for a desktop project", () => {
    const workflow = workflowOf(planNativeBuild("desktop", ["package.json", "src/main.ts"]));
    for (const os of ["windows-latest", "macos-latest", "ubuntu-latest"])
      expect(workflow).toContain(os);
    expect(workflow).toContain("electron-builder");
  });

  it("builds an iPhone simulator app on macOS", () => {
    const workflow = workflowOf(planNativeBuild("ios", ["project.yml", "Sources/App.swift"]));
    expect(workflow).toContain("runs-on: macos-latest");
    expect(workflow).toContain("name: ios-simulator-app");
  });

  it("uploads a screenshot of the running app for every buildable platform", () => {
    const plans = [
      planNativeBuild("android", ["settings.gradle.kts", "app/src/main/AndroidManifest.xml"]),
      planNativeBuild("flutter", ["pubspec.yaml", "lib/main.dart"]),
      planNativeBuild("desktop", ["package.json"]),
      planNativeBuild("ios", ["project.yml"]),
    ];
    for (const plan of plans) expect(workflowOf(plan)).toContain("name: app-preview");
  });

  it("refuses web projects and projects missing their essential files", () => {
    expect(planNativeBuild("web", ["index.html"]).ok).toBe(false);
    expect(planNativeBuild("android", ["README.md"]).ok).toBe(false);
    expect(planNativeBuild("flutter", ["pubspec.yaml"]).ok).toBe(false);
  });

  it("reports a build as successful only when GitHub finished it successfully", () => {
    expect(statusFromRun("queued", null)).toBe("queued");
    expect(statusFromRun("in_progress", null)).toBe("running");
    expect(statusFromRun("completed", "success")).toBe("success");
    expect(statusFromRun("completed", "failure")).toBe("failed");
    expect(statusFromRun("completed", "cancelled")).toBe("failed");
  });

  it("lets the assistant start a build with a tag the user never sees", () => {
    const reply = "Your app is ready.\n<nativeBuild/>";
    expect(wantsNativeBuild(reply)).toBe(true);
    expect(wantsNativeBuild("Your app is ready.")).toBe(false);
    expect(visibleAssistantText(reply)).not.toContain("nativeBuild");
  });

  it("tells the assistant how to request a build only on buildable platforms", () => {
    for (const id of ["android", "flutter", "desktop", "ios"] as const)
      expect(platformSystemPrompt(id)).toContain("<nativeBuild/>");
    expect(platformSystemPrompt("web")).not.toContain("<nativeBuild/>");
  });
});
