import { createFileRoute } from "@tanstack/react-router";
import type { ExecutionMode, ProviderId } from "@/lib/types";
import { isAppPlatform, type AppPlatform } from "@/lib/app-platforms";
import { ChatWorkspace } from "@/components/ChatWorkspace";

export const Route = createFileRoute("/chat/")({
  validateSearch: (
    search: Record<string, unknown>,
  ): {
    prompt?: string;
    provider?: ProviderId;
    model?: string;
    mode?: ExecutionMode;
    appPlatform?: AppPlatform;
  } => ({
    ...(typeof search["prompt"] === "string" ? { prompt: search["prompt"] } : {}),
    ...(search["provider"] === "lovable" ||
    search["provider"] === "openrouter" ||
    search["provider"] === "groq" ||
    search["provider"] === "gemini"
      ? { provider: search["provider"] }
      : {}),
    ...(typeof search["model"] === "string" ? { model: search["model"] } : {}),
    ...(search["mode"] === "build" ||
    search["mode"] === "plan" ||
    search["mode"] === "design" ||
    search["mode"] === "agent"
      ? { mode: search["mode"] }
      : {}),
    ...(isAppPlatform(search["appPlatform"]) ? { appPlatform: search["appPlatform"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "Workspace — Whiterchat" },
      {
        name: "description",
        content:
          "Build downloadable web, Flutter, Android, iOS and desktop apps with AI and automated checks.",
      },
      { property: "og:title", content: "Workspace — Whiterchat" },
      {
        property: "og:description",
        content:
          "Build downloadable web, Flutter, Android, iOS and desktop apps with AI and automated checks.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ChatIndexPage,
});

function ChatIndexPage() {
  const { prompt, provider, model, mode, appPlatform } = Route.useSearch();
  return (
    <ChatWorkspace
      {...(prompt ? { initialPrompt: prompt } : {})}
      {...(provider ? { initialProvider: provider } : {})}
      {...(model ? { initialModel: model } : {})}
      {...(mode ? { initialMode: mode } : {})}
      {...(appPlatform ? { initialPlatform: appPlatform } : {})}
    />
  );
}
