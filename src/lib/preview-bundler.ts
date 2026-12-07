import wasmUrl from "esbuild-wasm/esbuild.wasm?url";
import { buildPreviewHtml } from "@/lib/artifact-parser";
import { previewDependencies, previewEntry, resolvePreviewFile } from "@/lib/preview-project";
import type { WorkspaceFile } from "@/lib/types";

let initialized: Promise<typeof import("esbuild-wasm")> | null = null;
function compiler() {
  if (!initialized) {
    initialized = import("esbuild-wasm").then(async (esbuild) => {
      await esbuild.initialize({ wasmURL: wasmUrl });
      return esbuild;
    }).catch((error: unknown) => { initialized = null; throw error; });
  }
  return initialized;
}

/** Browser-only compilation. Generated code runs only inside the opaque-origin preview iframe. */
export async function bundlePreview(files: Record<string, WorkspaceFile>, page: string, headExtra: string): Promise<string> {
  const entry = previewEntry(files, page);
  if (!entry) return buildPreviewHtml(files, page, headExtra);
  const esbuild = await compiler();
  const dependencies = previewDependencies(files);
  const version = (name: string, fallback = "") => dependencies[name] ? `@${dependencies[name]}` : fallback;
  const reactVersion = version("react", "@19");
  const reactDomVersion = version("react-dom", reactVersion);
  const result = await esbuild.build({
    entryPoints: ["__preview_entry__"], bundle: true, write: false, format: "esm", platform: "browser",
    jsx: "automatic", outdir: "out", define: { "process.env.NODE_ENV": '"development"', "import.meta.env.DEV": "true", "import.meta.env.PROD": "false" },
    plugins: [{
      name: "workspace-files",
      setup(build) {
        build.onResolve({ filter: /.*/ }, (args) => {
          if (args.path === "__preview_entry__") return { path: args.path, namespace: "workspace" };
          if (/^https?:\/\//.test(args.path)) return { path: args.path, external: true };
          if (args.path.startsWith(".") || args.path.startsWith("/") || args.path.startsWith("@/")) {
            const path = resolvePreviewFile(files, args.path, args.importer);
            return path ? { path, namespace: "workspace" } : { errors: [{ text: `Missing workspace file: ${args.path} (from ${args.importer})` }] };
          }
          if (/^(react|react-dom)(\/|$)/.test(args.path)) return { path: args.path, external: true };
          const segments = args.path.split("/");
          const packageName = args.path.startsWith("@") ? segments.slice(0, 2).join("/") : segments[0] ?? args.path;
          const subpath = args.path.slice(packageName.length);
          if (/^(node:|fs$|path$|child_process$|net$|http$)/.test(packageName))
            return { errors: [{ text: `${args.path} needs a server runtime, not a browser preview` }] };
          return { path: `https://esm.sh/${packageName}${version(packageName)}${subpath}?external=react,react-dom`, external: true };
        });
        build.onLoad({ filter: /.*/, namespace: "workspace" }, (args) => {
          if (args.path === "__preview_entry__") return {
            contents: entry.mount ? `import React from 'react';import {createRoot} from 'react-dom/client';import App from './${entry.path}';createRoot(document.getElementById('root') || document.getElementById('app')).render(React.createElement(App));` : `import './${entry.path}';`,
            loader: "js",
          };
          const file = files[args.path];
          if (!file) return { errors: [{ text: `Missing file: ${args.path}` }] };
          const extension = args.path.split(".").pop() ?? "js";
          const loader = extension === "tsx" || extension === "ts" || extension === "jsx" || extension === "json" || extension === "css" ? extension : extension === "svg" ? "text" : "js";
          return { contents: loader === "css" ? file.content.replace(/@import\s+["']tailwindcss["'];?/g, "").replace(/@tailwind\s+\w+\s*;/g, "") : file.content, loader };
        });
      },
    }],
  });
  const js = result.outputFiles?.find((file) => file.path.endsWith(".js"))?.text ?? "";
  const css = result.outputFiles?.find((file) => file.path.endsWith(".css"))?.text ?? "";
  const importMap = JSON.stringify({ imports: {
    react: `https://esm.sh/react${reactVersion}`,
    "react/": `https://esm.sh/react${reactVersion}/`,
    "react-dom": `https://esm.sh/react-dom${reactDomVersion}?external=react`,
    "react-dom/": `https://esm.sh/react-dom${reactDomVersion}/`,
    "react-dom/client": `https://esm.sh/react-dom${reactDomVersion}/client?external=react`,
  } }).replace(/</g, "\\u003c");
  let html = files[page]?.content ?? '<!doctype html><html><head></head><body><div id="root"></div></body></html>';
  html = html.replace(/<script\b[^>]*src=["'](?!https?:\/\/)[^"']+["'][^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<link\b[^>]*href=["'](?!https?:\/\/)[^"']+\.css["'][^>]*>/gi, "");
  const safeCss = css.replace(/<\/style/gi, "<\\/style");
  const compiled = `<script type="importmap">${importMap}</script><script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script><style type="text/tailwindcss">${safeCss}</style>`;
  html = html.replace(/<\/body>/i, `<script type="module">${js.replace(/<\/script/gi, "<\\/script")}</script></body>`);
  return buildPreviewHtml({ "index.html": { path: "index.html", content: html, language: "html" } }, "index.html", headExtra + compiled);
}