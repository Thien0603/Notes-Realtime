import type { SaveSnapshotInput } from "@/types/contracts";

const BASE64_CHUNK_SIZE = 0x8000;

/**
 * Mã hóa Uint8Array thành chuỗi Base64 tương thích cả Node.js và Browser.
 */
export function uint8ArrayToBase64(bytes: Uint8Array): string {
  if (bytes.byteLength === 0) {
    return "";
  }

  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString(
      "base64",
    );
  }

  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK_SIZE) {
    const chunk = bytes.subarray(offset, offset + BASE64_CHUNK_SIZE);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

/**
 * Giải mã chuỗi Base64 thành Uint8Array tương thích cả Node.js và Browser.
 */
export function base64ToUint8Array(base64: string): Uint8Array {
  const normalized = base64.trim();
  if (!normalized) {
    return new Uint8Array(0);
  }

  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(normalized, "base64");
    return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  }

  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface DebouncedSnapshotSaverOptions {
  delayMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  isOnline?: () => boolean;
  onSave: (input?: SaveSnapshotInput) => Promise<void>;
  onError?: (error: unknown) => void;
}

export interface DebouncedSnapshotSaver {
  schedule: (input?: SaveSnapshotInput) => void;
  flush: (overrideInput?: SaveSnapshotInput) => Promise<void>;
  cancel: () => void;
  destroy: () => void;
  hasPending: () => boolean;
}

function mergeSaveInput(
  prev: SaveSnapshotInput | undefined,
  next: SaveSnapshotInput | undefined,
): SaveSnapshotInput | undefined {
  if (!prev && !next) return undefined;
  return {
    ...prev,
    ...next,
  };
}

/**
 * Bộ lưu snapshot có debounce (mặc định 1500ms) và hàng đợi retry khi mất mạng.
 */
export function createDebouncedSnapshotSaver(
  options: DebouncedSnapshotSaverOptions,
): DebouncedSnapshotSaver {
  const delayMs = options.delayMs ?? 1500;
  const maxRetries = options.maxRetries ?? 3;
  const retryBaseDelayMs = options.retryBaseDelayMs ?? 1500;
  const checkOnline =
    options.isOnline ??
    (() => (typeof navigator !== "undefined" ? navigator.onLine : true));

  let debounceTimer: ReturnType<typeof setTimeout> | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingInput: SaveSnapshotInput | undefined;
  let hasQueuedSave = false;
  let inFlight = false;
  let needsFollowUp = false;
  let retryCount = 0;
  let destroyed = false;

  const clearTimers = () => {
    if (debounceTimer !== null) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  };

  const executeSave = async (): Promise<void> => {
    if (destroyed) return;

    if (!checkOnline()) {
      hasQueuedSave = true;
      return;
    }

    if (inFlight) {
      needsFollowUp = true;
      hasQueuedSave = true;
      return;
    }

    const payload = pendingInput;
    pendingInput = undefined;
    hasQueuedSave = false;
    inFlight = true;

    try {
      await options.onSave(payload);
      retryCount = 0;
    } catch (error) {
      // Đưa lại payload vào hàng đợi nếu chưa có payload mới ghi đè
      pendingInput = mergeSaveInput(payload, pendingInput);
      hasQueuedSave = true;
      options.onError?.(error);

      if (!destroyed && checkOnline() && retryCount < maxRetries) {
        retryCount += 1;
        const backoff = retryBaseDelayMs * Math.pow(2, retryCount - 1);
        retryTimer = setTimeout(() => {
          retryTimer = null;
          void executeSave();
        }, backoff);
      }
    } finally {
      inFlight = false;
      if (!destroyed && needsFollowUp) {
        needsFollowUp = false;
        void executeSave();
      }
    }
  };

  const handleOnline = () => {
    if (!destroyed && hasQueuedSave) {
      retryCount = 0;
      void executeSave();
    }
  };

  if (typeof window !== "undefined") {
    window.addEventListener("online", handleOnline);
  }

  return {
    schedule(input?: SaveSnapshotInput) {
      if (destroyed) return;
      pendingInput = mergeSaveInput(pendingInput, input);
      hasQueuedSave = true;

      if (debounceTimer !== null) {
        clearTimeout(debounceTimer);
      }

      debounceTimer = setTimeout(() => {
        debounceTimer = null;
        void executeSave();
      }, delayMs);
    },

    async flush(overrideInput?: SaveSnapshotInput) {
      if (destroyed) return;
      clearTimers();
      if (overrideInput !== undefined) {
        pendingInput = mergeSaveInput(pendingInput, overrideInput);
      }
      hasQueuedSave = true;
      await executeSave();
    },

    cancel() {
      clearTimers();
      pendingInput = undefined;
      hasQueuedSave = false;
      needsFollowUp = false;
      retryCount = 0;
    },

    destroy() {
      if (destroyed) return;
      destroyed = true;
      clearTimers();
      pendingInput = undefined;
      hasQueuedSave = false;
      needsFollowUp = false;
      if (typeof window !== "undefined") {
        window.removeEventListener("online", handleOnline);
      }
    },

    hasPending() {
      return hasQueuedSave || inFlight;
    },
  };
}
