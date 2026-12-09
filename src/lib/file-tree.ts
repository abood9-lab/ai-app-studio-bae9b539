/** Pure helpers that turn the workspace's flat file paths into an explorer tree. */

export interface FileTreeNode {
  /** Label shown in the tree; a chain of single-child folders is merged ("src/components"). */
  name: string;
  /** Files keep their workspace path; folders use their slash-joined path without a leading slash. */
  path: string;
  kind: "folder" | "file";
  children: FileTreeNode[];
  /** Number of files at or below this node (1 for a file). */
  fileCount: number;
}

export interface FileTreeRow {
  node: FileTreeNode;
  depth: number;
}

interface Draft {
  name: string;
  path: string;
  kind: "folder" | "file";
  children: Map<string, Draft>;
}

const compare = (a: FileTreeNode, b: FileTreeNode) =>
  a.kind === b.kind
    ? a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" })
    : a.kind === "folder"
      ? -1
      : 1;

function finish(draft: Draft): FileTreeNode {
  if (draft.kind === "file") {
    return { name: draft.name, path: draft.path, kind: "file", children: [], fileCount: 1 };
  }
  const children = [...draft.children.values()].map(finish).sort(compare);
  const only = children.length === 1 ? children[0] : undefined;
  if (only && only.kind === "folder" && draft.name) {
    return { ...only, name: `${draft.name}/${only.name}` };
  }
  return {
    name: draft.name,
    path: draft.path,
    kind: "folder",
    children,
    fileCount: children.reduce((sum, child) => sum + child.fileCount, 0),
  };
}

/** Folders first, then files, each sorted by name. */
export function buildFileTree(paths: readonly string[]): FileTreeNode[] {
  const root: Draft = { name: "", path: "", kind: "folder", children: new Map() };
  for (const full of paths) {
    const parts = full.split("/").filter(Boolean);
    let node = root;
    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      const key = `${isFile ? "f" : "d"}:${part}`;
      let child = node.children.get(key);
      if (!child) {
        child = {
          name: part,
          path: isFile ? full : parts.slice(0, index + 1).join("/"),
          kind: isFile ? "file" : "folder",
          children: new Map(),
        };
        node.children.set(key, child);
      }
      node = child;
    });
  }
  return finish(root).children;
}

/** True when the file lives somewhere under the folder. */
export function isInsideFolder(filePath: string, folderPath: string): boolean {
  return filePath.replace(/^\/+/, "").startsWith(`${folderPath}/`);
}

/** Keeps the files whose path contains the query, and the folders that still hold one. */
export function filterFileTree(nodes: readonly FileTreeNode[], query: string): FileTreeNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...nodes];
  const result: FileTreeNode[] = [];
  for (const node of nodes) {
    if (node.kind === "file") {
      if (node.path.toLowerCase().includes(q)) result.push(node);
      continue;
    }
    const children = filterFileTree(node.children, q);
    if (children.length) {
      result.push({
        ...node,
        children,
        fileCount: children.reduce((sum, child) => sum + child.fileCount, 0),
      });
    }
  }
  return result;
}

/** The rows to draw, top to bottom, skipping everything inside a collapsed folder. */
export function flattenFileTree(
  nodes: readonly FileTreeNode[],
  collapsed: ReadonlySet<string>,
  depth = 0,
): FileTreeRow[] {
  const rows: FileTreeRow[] = [];
  for (const node of nodes) {
    rows.push({ node, depth });
    if (node.kind === "folder" && !collapsed.has(node.path)) {
      rows.push(...flattenFileTree(node.children, collapsed, depth + 1));
    }
  }
  return rows;
}

/** Every folder path in the tree. */
export function folderPaths(nodes: readonly FileTreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.kind === "folder" ? [node.path, ...folderPaths(node.children)] : [],
  );
}
