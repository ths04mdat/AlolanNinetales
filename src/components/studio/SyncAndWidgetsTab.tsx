import type { LiveWidgetsConfig, SiteConfig } from '../../../shared/schema';

export interface SyncAndWidgetsTabProps {
  config: SiteConfig;
  onChangeConfig: (nextOrUpdater: SiteConfig | ((prev: SiteConfig) => SiteConfig)) => void;
}

const FIELD =
  'min-h-11 w-full px-3 py-2 rounded-[var(--radius-voxel)] bg-[var(--chalk-board)] text-[var(--chalk-white)] border-[1.5px] border-[var(--chalk-line)] focus-visible:border-[var(--mc-torch)] text-sm';
const LABEL = 'text-xs font-semibold text-[var(--chalk-dust)]';
const H3 = 'm-0 mc-display text-xl text-[var(--chalk-white)]';
const toggleCls = (active: boolean) =>
  `min-h-11 min-w-11 px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-voxel)] border-[1.5px] text-xs font-semibold cursor-pointer ${
    active
      ? 'bg-[var(--mc-torch)] text-[var(--chalk-on-accent)] border-[var(--mc-torch)] shadow-[2px_2px_0_var(--chalk-shadow-hard)]'
      : 'bg-[var(--chalk-tile)] text-[var(--chalk-dust)] border-[var(--chalk-line)] hover:border-[var(--chalk-border)]'
  }`;

export function SyncAndWidgetsTab({ config, onChangeConfig }: SyncAndWidgetsTabProps) {
  const patchLiveWidgets = (patch: Partial<LiveWidgetsConfig>) =>
    onChangeConfig((prev) => ({ ...prev, liveWidgets: { ...prev.liveWidgets, ...patch } }));

  const widgets = config.liveWidgets;

  return (
    <div className="flex flex-col gap-6">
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
