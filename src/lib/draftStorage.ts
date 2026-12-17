import type { ProfileConfig } from '../types/config';
import { computeConfigFingerprint, validateProfileConfig } from './configValidation';

export const STUDIO_UNLOCKED_STORAGE_KEY = 'alolan_studio_unlocked_v1';
export const STUDIO_DRAFT_STORAGE_KEY = 'alolan_studio_draft_v1';

export interface StoredStudioDraft {
  config: ProfileConfig;
  baseFingerprint: string;
  updatedAt: string;
}

export interface ResolvedActiveConfig {
  activeConfig: ProfileConfig;
  hasDraft: boolean;
  hasConflict: boolean;
  isUnlocked: boolean;
}

function getDefaultSessionStorage(provided?: Storage): Storage | null {
  if (provided) return provided;
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function getDefaultLocalStorage(provided?: Storage): Storage | null {
  if (provided) return provided;
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Returns `true` when the Studio session is currently unlocked in `sessionStorage`.
 */
export function isStudioUnlocked(storage?: Storage): boolean {
  const target = getDefaultSessionStorage(storage);
  if (!target) return false;
  try {
    return target.getItem(STUDIO_UNLOCKED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Sets or clears the Studio session unlock flag without touching any saved `localStorage` draft.
 */
export function setStudioUnlocked(unlocked: boolean, storage?: Storage): void {
  const target = getDefaultSessionStorage(storage);
  if (!target) return;
  try {
    if (unlocked) {
      target.setItem(STUDIO_UNLOCKED_STORAGE_KEY, 'true');
    } else {
      target.removeItem(STUDIO_UNLOCKED_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access restrictions gracefully.
  }
}

/**
 * Persists a validated Studio draft and the deployed config fingerprint it branched from.
 */
export function saveDraft(
  config: ProfileConfig,
  baseFingerprint: string,
  storage?: Storage,
): void {
  const target = getDefaultLocalStorage(storage);
  if (!target) return;

  const payload: StoredStudioDraft = {
    config,
    baseFingerprint,
    updatedAt: new Date().toISOString(),
  };

  try {
    target.setItem(STUDIO_DRAFT_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or security errors gracefully.
  }
}

/**
 * Reads and schema-validates any saved Studio draft from `localStorage`.
 * Returns `null` on missing, corrupted, or schema-invalid payloads.
 */
export function readDraft(storage?: Storage): StoredStudioDraft | null {
  const target = getDefaultLocalStorage(storage);
  if (!target) return null;

  let raw: string | null = null;
  try {
    raw = target.getItem(STUDIO_DRAFT_STORAGE_KEY);
  } catch {
    return null;
  }

  if (!raw) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  if (!isPlainRecord(parsed)) {
    return null;
  }
  if (typeof parsed.baseFingerprint !== 'string' || parsed.baseFingerprint.trim().length === 0) {
    return null;
  }
  if (typeof parsed.updatedAt !== 'string' || parsed.updatedAt.trim().length === 0) {
    return null;
  }

  const validation = validateProfileConfig(parsed.config);
  if (!validation.ok) {
    return null;
  }

  return {
    config: validation.value,
    baseFingerprint: parsed.baseFingerprint,
    updatedAt: parsed.updatedAt,
  };
}

/**
 * Deletes any saved Studio draft from `localStorage`.
 */
export function clearDraft(storage?: Storage): void {
  const target = getDefaultLocalStorage(storage);
  if (!target) return;
  try {
    target.removeItem(STUDIO_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage access errors gracefully.
  }
}

/**
 * Resolves the active `ProfileConfig`: locked sessions always return the deployed config
 * with zero draft leakage, while unlocked sessions load a valid draft and flag fingerprint conflicts.
 */
export function resolveActiveConfig(
  deployedConfig: ProfileConfig,
  options?: { session?: Storage; local?: Storage },
): ResolvedActiveConfig {
  const unlocked = isStudioUnlocked(options?.session);
  if (!unlocked) {
    return {
      activeConfig: deployedConfig,
      hasDraft: false,
      hasConflict: false,
      isUnlocked: false,
    };
  }

  const draft = readDraft(options?.local);
  if (!draft) {
    return {
      activeConfig: deployedConfig,
      hasDraft: false,
      hasConflict: false,
      isUnlocked: true,
    };
  }

  const deployedFingerprint = computeConfigFingerprint(deployedConfig);
  const hasConflict = draft.baseFingerprint !== deployedFingerprint;

  return {
    activeConfig: draft.config,
    hasDraft: true,
    hasConflict,
    isUnlocked: true,
  };
}
