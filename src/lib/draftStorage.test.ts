import { beforeEach, describe, expect, it } from 'vitest';
import seedConfigJson from '../test/fixtures/seed.profile.config.json';
import type { ProfileConfig } from '../types/config';
import { computeConfigFingerprint } from './configValidation';
import {
  clearDraft,
  isStudioUnlocked,
  readDraft,
  resolveActiveConfig,
  saveDraft,
  setStudioUnlocked,
  STUDIO_DRAFT_STORAGE_KEY,
  STUDIO_UNLOCKED_STORAGE_KEY,
} from './draftStorage';

const seedConfig = seedConfigJson as ProfileConfig;

function cloneConfig(mutator?: (cfg: ProfileConfig) => void): ProfileConfig {
  const copy = JSON.parse(JSON.stringify(seedConfig)) as ProfileConfig;
  if (mutator) mutator(copy);
  return copy;
}

describe('draftStorage', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it('tracks studio unlock state in sessionStorage using ToQGer storage keys', () => {
    expect(STUDIO_UNLOCKED_STORAGE_KEY).toBe('toqger_studio_unlocked_v1');
    expect(STUDIO_DRAFT_STORAGE_KEY).toBe('toqger_studio_draft_v1');
    expect(isStudioUnlocked(window.sessionStorage)).toBe(false);

    setStudioUnlocked(true, window.sessionStorage);
    expect(isStudioUnlocked(window.sessionStorage)).toBe(true);

    setStudioUnlocked(false, window.sessionStorage);
    expect(isStudioUnlocked(window.sessionStorage)).toBe(false);
  });

  it('returns deployed config with no draft or conflict when Studio is locked even if a valid draft exists', () => {
    const deployed = cloneConfig();
    const draftConfig = cloneConfig((cfg) => {
      cfg.profile.displayName = 'Edited Draft Name';
    });
    const fingerprint = computeConfigFingerprint(deployed);

    saveDraft(draftConfig, fingerprint, window.localStorage);
    expect(isStudioUnlocked(window.sessionStorage)).toBe(false);

    const resolved = resolveActiveConfig(deployed, {
      session: window.sessionStorage,
      local: window.localStorage,
    });

    expect(resolved).toEqual({
      activeConfig: deployed,
      hasDraft: false,
      hasConflict: false,
      isUnlocked: false,
    });
  });

  it('returns the draft without conflict when Studio is unlocked and deployed fingerprint matches', () => {
    const deployed = cloneConfig();
    const draftConfig = cloneConfig((cfg) => {
      cfg.profile.displayName = 'Aurora Draft';
    });
    const fingerprint = computeConfigFingerprint(deployed);

    saveDraft(draftConfig, fingerprint, window.localStorage);
    setStudioUnlocked(true, window.sessionStorage);

    const resolved = resolveActiveConfig(deployed, {
      session: window.sessionStorage,
      local: window.localStorage,
    });

    expect(resolved.isUnlocked).toBe(true);
    expect(resolved.hasDraft).toBe(true);
    expect(resolved.hasConflict).toBe(false);
    expect(resolved.activeConfig.profile.displayName).toBe('Aurora Draft');
  });

  it('surfaces hasConflict=true alongside the draft when deployed config changed since draft was saved', () => {
    const originalDeployed = cloneConfig();
    const newerDeployed = cloneConfig((cfg) => {
      cfg.profile.bio = 'New deployed bio';
    });
    const draftConfig = cloneConfig((cfg) => {
      cfg.profile.displayName = 'Unsaved Draft';
    });

    saveDraft(draftConfig, computeConfigFingerprint(originalDeployed), window.localStorage);
    setStudioUnlocked(true, window.sessionStorage);

    const resolved = resolveActiveConfig(newerDeployed, {
      session: window.sessionStorage,
      local: window.localStorage,
    });

    expect(resolved.isUnlocked).toBe(true);
    expect(resolved.hasDraft).toBe(true);
    expect(resolved.hasConflict).toBe(true);
    expect(resolved.activeConfig.profile.displayName).toBe('Unsaved Draft');
  });

  it('never throws on corrupted JSON or schema-invalid draft payloads and falls back cleanly to deployed', () => {
    const deployed = cloneConfig();
    setStudioUnlocked(true, window.sessionStorage);

    window.localStorage.setItem(STUDIO_DRAFT_STORAGE_KEY, '{bad-json');
    expect(readDraft(window.localStorage)).toBeNull();
    expect(
      resolveActiveConfig(deployed, {
        session: window.sessionStorage,
        local: window.localStorage,
      }),
    ).toEqual({
      activeConfig: deployed,
      hasDraft: false,
      hasConflict: false,
      isUnlocked: true,
    });

    window.localStorage.setItem(
      STUDIO_DRAFT_STORAGE_KEY,
      JSON.stringify({
        config: { profile: { displayName: 'Missing required fields' } },
        baseFingerprint: 'cfg-1234',
        updatedAt: '2026-12-17T00:00:00.000Z',
      }),
    );
    expect(readDraft(window.localStorage)).toBeNull();
    expect(
      resolveActiveConfig(deployed, {
        session: window.sessionStorage,
        local: window.localStorage,
      }),
    ).toEqual({
      activeConfig: deployed,
      hasDraft: false,
      hasConflict: false,
      isUnlocked: true,
    });
  });

  it('keeps localStorage draft intact when locking Studio while immediately restoring deployed config', () => {
    const deployed = cloneConfig();
    const draftConfig = cloneConfig((cfg) => {
      cfg.profile.displayName = 'Persisted Draft';
    });
    const fingerprint = computeConfigFingerprint(deployed);

    setStudioUnlocked(true, window.sessionStorage);
    saveDraft(draftConfig, fingerprint, window.localStorage);

    setStudioUnlocked(false, window.sessionStorage);

    const lockedResolved = resolveActiveConfig(deployed, {
      session: window.sessionStorage,
      local: window.localStorage,
    });
    expect(lockedResolved.isUnlocked).toBe(false);
    expect(lockedResolved.hasDraft).toBe(false);
    expect(lockedResolved.activeConfig).toEqual(deployed);

    const storedDraft = readDraft(window.localStorage);
    expect(storedDraft).not.toBeNull();
    expect(storedDraft?.config.profile.displayName).toBe('Persisted Draft');
  });

  it('clears the saved draft cleanly with clearDraft', () => {
    const deployed = cloneConfig();
    saveDraft(deployed, computeConfigFingerprint(deployed), window.localStorage);
    expect(readDraft(window.localStorage)).not.toBeNull();

    clearDraft(window.localStorage);
    expect(readDraft(window.localStorage)).toBeNull();
  });
});
