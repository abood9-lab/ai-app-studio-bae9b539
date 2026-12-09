import { describe, expect, it } from "vitest";
import {
  buildFileTree,
  filterFileTree,
  flattenFileTree,
  folderPaths,
  isInsideFolder,
} from "@/lib/file-tree";

const PATHS = [
  "index.html",
  "src/main.tsx",
  "src/components/ui/Button.tsx",
  "src/components/ui/Card.tsx",
  "src/lib/utils.ts",
  "README.md",
];

describe("file tree", () => {
  it("nests files in folders, folders first and sorted by name", () => {
    const tree = buildFileTree(PATHS);
    expect(tree.map((n) => `${n.kind}:${n.name}`)).toEqual([
      "folder:src",
      "file:index.html",
      "file:README.md",
    ]);
    const src = tree[0];
    expect(src?.fileCount).toBe(4);
    expect(src?.children.map((n) => n.name)).toEqual(["components/ui", "lib", "main.tsx"]);
  });

  it("merges a chain of single-child folders into one row", () => {
    const merged = buildFileTree(PATHS)[0]?.children[0];
    expect(merged?.path).toBe("src/components/ui");
    expect(merged?.children.map((n) => n.path)).toEqual([
      "src/components/ui/Button.tsx",
      "src/components/ui/Card.tsx",
    ]);
  });

  it("hides the contents of collapsed folders", () => {
    const tree = buildFileTree(PATHS);
    expect(flattenFileTree(tree, new Set()).length).toBe(9);
    const rows = flattenFileTree(tree, new Set(["src/components/ui"]));
    expect(rows.map((r) => r.node.name)).toEqual([
      "src",
      "components/ui",
      "lib",
      "utils.ts",
      "main.tsx",
      "index.html",
      "README.md",
    ]);
    expect(flattenFileTree(tree, new Set(["src"])).length).toBe(3);
  });

  it("filters to matching files and keeps only their folders", () => {
    const tree = filterFileTree(buildFileTree(PATHS), "button");
    expect(flattenFileTree(tree, new Set()).map((r) => r.node.path)).toEqual([
      "src",
      "src/components/ui",
      "src/components/ui/Button.tsx",
    ]);
    expect(tree[0]?.fileCount).toBe(1);
  });

  it("knows which folders contain a file", () => {
    expect(folderPaths(buildFileTree(PATHS))).toEqual(["src", "src/components/ui", "src/lib"]);
    expect(isInsideFolder("src/components/ui/Button.tsx", "src")).toBe(true);
    expect(isInsideFolder("/src/main.tsx", "src")).toBe(true);
    expect(isInsideFolder("srcx/main.tsx", "src")).toBe(false);
  });
});
