import type { WorkspaceFile } from "@/lib/types";

type Files = Record<string, WorkspaceFile>;
export function normalizePreviewPath(path: string): string {
  const parts: string[] = [];
  for (const part of path.replace(/\\/g, "/").split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return parts.join("/");
}

export function resolvePreviewFile(files: Files, request: string, importer = ""): string | null {
  const base = request.startsWith("@/") ? `src/${request.slice(2)}` : request.startsWith("/") ? request.slice(1)
    : `${importer.slice(0, importer.lastIndexOf("/") + 1)}${request}`;
  const path = normalizePreviewPath(base.replace(/[?#].*$/, ""));
  return [path, ...[".tsx", ".ts", ".jsx", ".js", ".mjs", ".json", ".css"].map((ext) => path + ext),
    ...[".tsx", ".ts", ".jsx", ".js"].map((ext) => `${path}/index${ext}`)].find((key) => files[key]) ?? null;
}

export function previewEntry(files: Files, page = "index.html"): { path: string; mount: boolean } | null {
  const html = files[page]?.content ?? "";
  const scripts = [...html.matchAll(/<script\b[^>]*src=["']([^"']+)["'][^>]*>/gi)];
  for (const script of scripts) {
    const src = script[1];
    if (!src || /^https?:/i.test(src)) continue;
    const path = resolvePreviewFile(files, src, page);
    if (path && /\.[jt]sx?$/.test(path) && (/\.[jt]sx$|\.ts$/.test(path) || /\bimport\s|\bexport\s/.test(files[path]?.content ?? "")))
      return { path, mount: false };
  }
  for (const path of ["src/main.tsx", "src/main.jsx", "src/index.tsx", "src/index.jsx", "main.tsx", "main.jsx", "src/main.ts", "src/main.js"])
    if (files[path]) return { path, mount: false };
  for (const path of ["src/App.tsx", "src/App.jsx", "App.tsx", "App.jsx"])
    if (files[path]) return { path, mount: true };
  return null;
}

export function previewDependencies(files: Files): Record<string, string> {
  try {
    const manifest: unknown = JSON.parse(files["package.json"]?.content ?? "{}");
    if (!manifest || typeof manifest !== "object" || !("dependencies" in manifest)) return {};
    const deps = manifest.dependencies;
    if (!deps || typeof deps !== "object") return {};
    return Object.fromEntries(Object.entries(deps).filter((entry): entry is [string, string] => typeof entry[1] === "string" && /^[\w^~.*+| <>=-]+$/.test(entry[1])));
  } catch { return {}; }
}