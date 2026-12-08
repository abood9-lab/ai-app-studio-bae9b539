import { useCallback, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { manageProjectSecrets } from "@/lib/workspace.functions";

/** Saves and removes project keys; values go straight to the server and are never kept in the page. */
export function useProjectSecrets(
  /** Creates the project when it does not exist yet and returns its id. */
  ensureProject: () => Promise<string>,
  onKeysChanged: (names: string[]) => void,
) {
  const manage = useServerFn(manageProjectSecrets);
  const [busy, setBusy] = useState("");

  const save = useCallback(
    async (name: string, value: string) => {
      setBusy(name);
      try {
        const projectId = await ensureProject();
        const result = await manage({ data: { projectId, action: "save", name, value } });
        onKeysChanged(result.keys.map((key) => key.name));
        toast.success(`${name} saved securely`);
        return true;
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not save key");
        return false;
      } finally {
        setBusy("");
      }
    },
    [ensureProject, manage, onKeysChanged],
  );

  const remove = useCallback(
    async (name: string) => {
      setBusy(name);
      try {
        const projectId = await ensureProject();
        const result = await manage({ data: { projectId, action: "delete", name } });
        onKeysChanged(result.keys.map((key) => key.name));
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not remove key");
      } finally {
        setBusy("");
      }
    },
    [ensureProject, manage, onKeysChanged],
  );

  return { busy, save, remove };
}
