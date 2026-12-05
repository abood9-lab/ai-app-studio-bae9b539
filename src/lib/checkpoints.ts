/** Project checkpoints: saved copies of a project's files that can be compared and restored. */

/** Most checkpoints kept per project; older ones are removed when a new one is saved. */
export const MAX_CHECKPOINTS = 30;

export type FileContents = Record<string, string>;

export interface CheckpointDiff {
  added: string[];
  removed: string[];
  changed: string[];
}

/** What changed going from `from` (the checkpoint) to `to` (the current files). */
export function diffFiles(from: FileContents, to: FileContents): CheckpointDiff {
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];
  for (const path of Object.keys(to)) {
    if (!(path in from)) added.push(path);
    else if (from[path] !== to[path]) changed.push(path);
  }
  for (const path of Object.keys(from)) if (!(path in to)) removed.push(path);
  return { added: added.sort(), removed: removed.sort(), changed: changed.sort() };
}

/** Line-level summary of one file's change: how many lines were added and removed. */
export function lineStats(before: string, after: string): { added: number; removed: number } {
  const a = before.split("\n");
  const b = after.split("\n");
  const counts = new Map<string, number>();
  for (const line of a) counts.set(line, (counts.get(line) ?? 0) + 1);
  let kept = 0;
  for (const line of b) {
    const n = counts.get(line) ?? 0;
    if (n > 0) {
      counts.set(line, n - 1);
      kept++;
    }
  }
  return { added: b.length - kept, removed: a.length - kept };
}
