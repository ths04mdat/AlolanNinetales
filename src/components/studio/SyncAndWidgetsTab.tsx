import { useEffect, useRef, useState } from 'react';
import { ArrowsClockwise, CheckCircle, Clock, WarningCircle } from '@phosphor-icons/react';
import type { LiveWidgetsConfig, SiteConfig } from '../../../shared/schema';
import {
  StudioAuthError,
  syncStudioAvatars,
  type AvatarSyncReport,
  type SyncedAvatarRow,
} from '../../lib/studioApiClient';

export interface SyncAndWidgetsTabProps {
  config: SiteConfig;
  syncedAvatars: readonly SyncedAvatarRow[];
  onChangeConfig: (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => void;
  onSyncedAvatarsChange: (
    updater: SyncedAvatarRow[] | ((prev: SyncedAvatarRow[]) => SyncedAvatarRow[]),
  ) => void;
  onAuthError?: (error: StudioAuthError) => void;
}

const FIELD =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const BTN =
  'min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-tile)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] hover:border-[var(--mc-torch)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const BTN_PRIMARY =
  'min-h-11 min-w-11 px-4 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[1.5px] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
const LABEL = 'text-xs font-semibold text-[var(--chalk-dust)]';
const H3 = 'm-0 mc-display text-xl text-[var(--chalk-white)]';
const toggleCls = (active: boolean) =>
  `min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${
    active
      ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
      : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'
  }`;

function cleanHandleValue(raw: string): string {
  return raw.trim().replace(/^@+/, '');
}

function toAccountKey(platform: string, handle: string): string {
  return `${platform.trim().toLowerCase()}:${cleanHandleValue(handle).toLowerCase()}`;
}

function isSafeR2Key(r2Key: string): boolean {
  return r2Key.length > 0 && !r2Key.startsWith('/') && !r2Key.includes('..') && !r2Key.includes('\\');
}

function statusToneClass(status: 'ok' | 'stale' | 'error' | 'pending'): string {
  if (status === 'ok') return 'border-[var(--mc-emerald)] text-[var(--mc-emerald)]';
  if (status === 'stale') return 'border-[var(--mc-torch)] text-[var(--mc-torch)]';
  if (status === 'error') return 'border-[var(--mc-redstone)] text-[var(--mc-redstone)]';
  return 'border-[var(--chalk-border)] text-[var(--chalk-faint)]';
}

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Never';
  return iso.replace('T', ' ').slice(0, 16);
}

export function SyncAndWidgetsTab({
  config,
  syncedAvatars,
  onChangeConfig,
  onSyncedAvatarsChange,
  onAuthError,
}: SyncAndWidgetsTabProps) {
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncingKey, setSyncingKey] = useState<string | null>(null);
  const [report, setReport] = useState<AvatarSyncReport | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const avatarMap = new Map<string, SyncedAvatarRow>();
  for (const row of syncedAvatars) {
    avatarMap.set(row.accountKey.toLowerCase(), row);
  }

  const connectedItems = config.sections.flatMap((section) =>
    section.items
      .filter((item) => item.connectedAccount !== undefined)
      .map((item) => ({
        sectionId: section.id,
        sectionTitle: section.title,
        item,
        account: item.connectedAccount!,
        cleanHandle: cleanHandleValue(item.connectedAccount!.handle),
        accountKey: toAccountKey(item.connectedAccount!.platform, item.connectedAccount!.handle),
      })),
  );

  const patchConnectedAccount = (
    sectionId: string,
    itemId: string,
    patch: Partial<{ confirmed: boolean; autoSyncAvatar: boolean }>,
  ) => {
    onChangeConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((section) =>
        section.id !== sectionId ? section : {
          ...section,
          items: section.items.map((item) =>
            item.id !== itemId || !item.connectedAccount ? item : {
              ...item,
              connectedAccount: { ...item.connectedAccount, ...patch },
            },
          ),
        },
      ),
    }));
  };

  const patchLiveWidgets = (patch: Partial<LiveWidgetsConfig>) =>
    onChangeConfig((prev) => ({ ...prev, liveWidgets: { ...prev.liveWidgets, ...patch } }));

  const handleSyncAll = async () => {
    setErrorMessage(null); setStatusMessage(null); setSyncingAll(true);
    try {
      const response = await syncStudioAvatars();
      if (!mountedRef.current || response.mode !== 'all') return;
      setReport(response.report);
      onSyncedAvatarsChange((prev) => {
        const merged = new Map(prev.map((row) => [row.accountKey.toLowerCase(), row]));
        for (const row of response.report.results) merged.set(row.accountKey.toLowerCase(), row);
        return Array.from(merged.values());
      });
      setStatusMessage(`Sync complete: ${response.report.updated} updated, ${response.report.unchanged} unchanged.`);
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
      setErrorMessage(error instanceof Error ? error.message : 'Failed to sync avatars.');
    } finally {
      if (mountedRef.current) setSyncingAll(false);
    }
  };

  const handleSyncSingle = async (platform: string, handle: string, accountKey: string, title: string) => {
    setErrorMessage(null); setStatusMessage(null); setSyncingKey(accountKey);
    try {
      const response = await syncStudioAvatars({ platform, handle });
      if (!mountedRef.current || response.mode !== 'single') return;
      onSyncedAvatarsChange((prev) => [
        response.avatar,
        ...prev.filter((row) => row.accountKey.toLowerCase() !== response.avatar.accountKey.toLowerCase()),
      ]);
      if (response.avatar.status === 'error') {
        setErrorMessage(
          response.avatar.errorReason
            ? `Failed to sync ${title}: ${response.avatar.errorReason}`
            : `Failed to sync ${title}. Upload a thumbnail manually in Links.`,
        );
      } else {
        setStatusMessage(
          response.avatar.status === 'stale' && response.avatar.errorReason
            ? `Kept cached avatar for ${title} (${response.avatar.errorReason}).`
            : `Synced ${title} (${response.avatar.status}).`,
        );
      }
    } catch (error: unknown) {
      if (!mountedRef.current) return;
      if (error instanceof StudioAuthError) { onAuthError?.(error); return; }
      setErrorMessage(error instanceof Error ? error.message : `Failed to sync ${title}.`);
    } finally {
      if (mountedRef.current) setSyncingKey(null);
    }
  };

  const widgets = config.liveWidgets;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-4 pb-5 border-b border-[var(--chalk-line)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className={H3}>R2 Auto-Avatar Sync</h3>
          <button type="button" disabled={syncingAll} onClick={() => void handleSyncAll()} className={BTN_PRIMARY}>
            <ArrowsClockwise className={`w-4 h-4 shrink-0 ${syncingAll ? 'animate-spin' : ''}`} aria-hidden={true} />
            <span>{syncingAll ? 'Syncing…' : 'Sync All Now'}</span>
          </button>
        </div>

        <p className="m-0 text-xs leading-relaxed text-[var(--chalk-dust)]">
          Synced avatars are mirrored to R2 and served from `/media/...` so public pages never leak third-party hotlink errors.
        </p>

        {errorMessage && (
          <div role="alert" className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] border-[1.5px] border-[var(--mc-redstone)] text-xs text-[var(--mc-redstone)] flex items-center gap-2">
            <WarningCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
            <span>{errorMessage}</span>
          </div>
        )}
        {statusMessage && <p role="status" className="m-0 text-xs text-[var(--mc-emerald)]">{statusMessage}</p>}

        {report && (
          <div className="p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-border)] flex flex-wrap items-center gap-3 text-xs mc-mono mc-tabular">
            <span className="text-[var(--mc-emerald)]">Updated: {report.updated}</span>
            <span className="text-[var(--chalk-dust)]">Unchanged: {report.unchanged}</span>
            <span className="text-[var(--mc-torch)]">Stale: {report.stale}</span>
            <span className="text-[var(--mc-redstone)]">Failed: {report.failed}</span>
          </div>
        )}

        {connectedItems.length === 0 ? (
          <p className="m-0 p-3 text-xs text-[var(--chalk-faint)] border border-dashed border-[var(--chalk-line)] rounded-[var(--radius-voxel)]">
            No items have connected accounts configured yet. Add one in the Links tab.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            {connectedItems.map(({ sectionId, item, account, cleanHandle, accountKey }) => {
              const row = avatarMap.get(accountKey);
              const badgeStatus = row?.status ?? 'pending';
              const isBusy = syncingAll || syncingKey === accountKey;

              return (
                <article key={`${sectionId}-${item.id}`} className="p-3.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] flex flex-col gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {row && isSafeR2Key(row.r2Key) ? (
                        <img
                          src={`/media/${row.r2Key}`}
                          alt={`${item.title} synced avatar`}
                          className="w-11 h-11 rounded-[var(--radius-voxel)] border-[1.5px] border-[var(--chalk-line)] object-cover bg-[var(--chalk-board)] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-[var(--radius-voxel)] border border-dashed border-[var(--chalk-line)] bg-[var(--chalk-board)] flex items-center justify-center shrink-0">
                          <Clock className="w-4 h-4 text-[var(--chalk-faint)]" aria-hidden={true} />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="m-0 text-sm font-semibold text-[var(--chalk-white)] truncate">{item.title}</p>
                          <span className={`mc-mono text-xs px-2 py-0.5 rounded-[var(--radius-voxel)] border uppercase ${statusToneClass(badgeStatus)}`}>
                            {badgeStatus}
                          </span>
                        </div>
                        <p className="m-0 mc-mono text-xs text-[var(--chalk-dust)] truncate">
                          {account.platform}:{cleanHandle}
                        </p>
                        <p className="m-0 mc-mono mc-tabular text-xs text-[var(--chalk-faint)]">
                          Checked: {formatTimestamp(row?.lastCheckedAt)} · Changed: {formatTimestamp(row?.lastChangedAt)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isBusy}
                      aria-label={`Sync ${item.title} (${account.platform}:${cleanHandle})`}
                      onClick={() => void handleSyncSingle(account.platform, cleanHandle, accountKey, item.title)}
                      className={BTN}
                    >
                      <ArrowsClockwise className={`w-4 h-4 shrink-0 ${syncingKey === accountKey ? 'animate-spin' : ''}`} aria-hidden={true} />
                      <span>Sync</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      aria-pressed={account.confirmed}
                      onClick={() => patchConnectedAccount(sectionId, item.id, { confirmed: !account.confirmed })}
                      className={toggleCls(account.confirmed)}
                    >
                      <CheckCircle className="w-4 h-4 shrink-0" aria-hidden={true} />
                      <span>Confirmed: {account.confirmed ? 'On' : 'Off'}</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={account.autoSyncAvatar}
                      onClick={() => patchConnectedAccount(sectionId, item.id, { autoSyncAvatar: !account.autoSyncAvatar })}
                      className={toggleCls(account.autoSyncAvatar)}
                    >
                      <span>Auto-sync Avatar: {account.autoSyncAvatar ? 'On' : 'Off'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h3 className={H3}>Live Widgets Config</h3>
        <div className="p-3.5 rounded-[var(--radius-voxel)] bg-[var(--chalk-card)] border-[1.5px] border-[var(--chalk-line)] grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <span className={LABEL}>Spotify</span>
            <button
              type="button"
              aria-pressed={widgets.spotifyEnabled}
              onClick={() => patchLiveWidgets({ spotifyEnabled: !widgets.spotifyEnabled })}
              className={`${toggleCls(widgets.spotifyEnabled)} self-start`}
            >
              Spotify Widget: {widgets.spotifyEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="live-spotify-mode" className={LABEL}>Spotify Mode</label>
            <select
              id="live-spotify-mode"
              value={widgets.spotifyMode}
              onChange={(e) =>
                patchLiveWidgets({
                  spotifyMode: e.target.value as LiveWidgetsConfig['spotifyMode'],
                })
              }
              className={FIELD}
            >
              <option value="now_playing">Now Playing</option>
              <option value="recent">Recent Tracks</option>
              <option value="both">Both</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className={LABEL}>GitHub Activity</span>
            <button
              type="button"
              aria-pressed={widgets.githubEnabled}
              onClick={() => patchLiveWidgets({ githubEnabled: !widgets.githubEnabled })}
              className={`${toggleCls(widgets.githubEnabled)} self-start`}
            >
              GitHub Widget: {widgets.githubEnabled ? 'On' : 'Off'}
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="live-github-username" className={LABEL}>GitHub Username</label>
            <input
              id="live-github-username"
              type="text"
              value={widgets.githubUsername}
              onChange={(e) => {
                const next = e.target.value.trim();
                if (next.length > 0) patchLiveWidgets({ githubUsername: next });
              }}
              className={`${FIELD} mc-mono`}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
