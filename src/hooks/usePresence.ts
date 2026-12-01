"use client";

import { useEffect, useState } from "react";
import type { Awareness } from "y-protocols/awareness";
import type { CollaboratorPresence } from "@/types/notes";
import { extractAwarenessCollaborators } from "@/lib/collab/awareness";

export interface UsePresenceOptions {
  includeLocal?: boolean;
}

/**
 * Hook theo dõi Yjs Awareness và trả về danh sách cộng tác viên đang trực tuyến.
 */
export function usePresence(
  awareness: Awareness | null | undefined,
  options?: UsePresenceOptions,
): CollaboratorPresence[] {
  const includeLocal = options?.includeLocal ?? true;

  const [collaborators, setCollaborators] = useState<CollaboratorPresence[]>(
    () =>
      awareness
        ? extractAwarenessCollaborators(awareness, { includeLocal })
        : [],
  );

  useEffect(() => {
    if (!awareness) {
      setCollaborators([]);
      return;
    }

    const syncState = () => {
      setCollaborators(
        extractAwarenessCollaborators(awareness, { includeLocal }),
      );
    };

    syncState();
    awareness.on("change", syncState);

    return () => {
      awareness.off("change", syncState);
    };
  }, [awareness, includeLocal]);

  return collaborators;
}
