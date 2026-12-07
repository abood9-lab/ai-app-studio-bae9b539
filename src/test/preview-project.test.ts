import { describe, expect, it } from "vitest";
import { previewEntry, resolvePreviewFile } from "@/lib/preview-project";
import type { WorkspaceFile } from "@/lib/types";

const file = (path: string, content = ""): WorkspaceFile => ({ path, content, language: "text" });
describe("multi-file preview", () => {
  it("selects a TSX module referenced from index.html", () => {
    const files = { "index.html": file("index.html", '<div id="root"></div><script type="module" src="/src/main.tsx"></script>'), "src/main.tsx": file("src/main.tsx") };
    expect(previewEntry(files)).toEqual({ path: "src/main.tsx", mount: false });
  });
  it("resolves relative TSX components and src aliases", () => {
    const files = { "src/components/Button.tsx": file("src/components/Button.tsx") };
    expect(resolvePreviewFile(files, "./components/Button", "src/main.tsx")).toBe("src/components/Button.tsx");
    expect(resolvePreviewFile(files, "@/components/Button", "src/main.tsx")).toBe("src/components/Button.tsx");
  });
  it("mounts standalone React App files", () => {
    expect(previewEntry({ "src/App.tsx": file("src/App.tsx") })).toEqual({ path: "src/App.tsx", mount: true });
  });
  it("keeps plain HTML and server-only projects out of browser compilation", () => {
    expect(previewEntry({ "index.html": file("index.html", '<script src="app.js"></script>'), "app.js": file("app.js", "console.log('hi')") })).toBeNull();
    expect(previewEntry({ "main.py": file("main.py") })).toBeNull();
  });
});