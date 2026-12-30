import { Disc, Star } from '../common/ChalkUiIcons';
import { sanitizeExternalUrl } from '../../../shared/sanitize';
import en from '../../i18n/en.json';
import type { GitHubSnapshot, SpotifyLiveState } from '../../lib/apiClient';
import { ChalkExternalIcon, ChalkPlatformIcon } from '../common/ChalkIcons';
import { SafeImage } from '../common/SafeImage';

export interface LiveWidgetsLabels {
  spotifyLabel: string;
  spotifyNowPlaying: string;
  spotifyRecentlyPlayed: string;
  spotifyOpen: string;
  githubLabel: string;
  githubRepos: string;
  githubStars: string;
  githubViewProfile: string;
}

export interface LiveWidgetsStripProps {
  spotify: SpotifyLiveState | null;
  github: GitHubSnapshot | null;
  surface: 'overworld' | 'work';
  spotifyMode?: 'now_playing' | 'recent' | 'both';
  labels?: Partial<LiveWidgetsLabels>;
}

const DEFAULT_LABELS: LiveWidgetsLabels = {
  spotifyLabel: en.liveWidgets.spotifyLabel, spotifyNowPlaying: en.liveWidgets.spotifyNowPlaying,
  spotifyRecentlyPlayed: en.liveWidgets.spotifyRecentlyPlayed, spotifyOpen: en.liveWidgets.spotifyOpen,
  githubLabel: en.liveWidgets.githubLabel, githubRepos: en.liveWidgets.githubRepos,
  githubStars: en.liveWidgets.githubStars, githubViewProfile: en.liveWidgets.githubViewProfile,
};

function mergeLabels(overrides?: Partial<LiveWidgetsLabels>): LiveWidgetsLabels {
  if (!overrides) return DEFAULT_LABELS;
  return {
    spotifyLabel: overrides.spotifyLabel ?? DEFAULT_LABELS.spotifyLabel,
    spotifyNowPlaying: overrides.spotifyNowPlaying ?? DEFAULT_LABELS.spotifyNowPlaying,
    spotifyRecentlyPlayed: overrides.spotifyRecentlyPlayed ?? DEFAULT_LABELS.spotifyRecentlyPlayed,
    spotifyOpen: overrides.spotifyOpen ?? DEFAULT_LABELS.spotifyOpen,
    githubLabel: overrides.githubLabel ?? DEFAULT_LABELS.githubLabel,
    githubRepos: overrides.githubRepos ?? DEFAULT_LABELS.githubRepos,
    githubStars: overrides.githubStars ?? DEFAULT_LABELS.githubStars,
    githubViewProfile: overrides.githubViewProfile ?? DEFAULT_LABELS.githubViewProfile,
  };
}

/**
 * Live storefront telemetry strip: Chalk Jukebox (Spotify) + GitHub Engineering Snapshot.
 * Strictly omits public follower counts and sanitizes all external URLs.
 */
export function LiveWidgetsStrip({
  spotify,
  github,
  surface,
  spotifyMode = 'both',
  labels,
}: LiveWidgetsStripProps) {
  const showSpotify = Boolean(
    spotify && (spotifyMode === 'both' || (spotifyMode === 'now_playing' ? spotify.isPlaying : !spotify.isPlaying)),
  );
  const showGithub = Boolean(github);
  if (!showSpotify && !showGithub) return null;

  const copy = mergeLabels(labels);
  const safeTrackUrl = spotify ? sanitizeExternalUrl(spotify.trackUrl) : null;
  const safeProfileUrl = github ? sanitizeExternalUrl(github.profileUrl) : null;
  const spotifyGlassClass = surface === 'work' ? 'mc-glass-sky' : 'mc-glass-soul';
  const githubGlassClass = 'mc-glass-mint';
  const trackText = spotify ? (
    <>
      <span className="truncate">{spotify.trackName}</span>
      <span className="text-xs font-normal text-[var(--chalk-dust)] truncate">— {spotify.artistName}</span>
    </>
  ) : null;

  return (
    <section
      aria-label={`${copy.spotifyLabel} & ${copy.githubLabel}`}
      className="flex flex-col gap-3 w-full"
    >
      {showSpotify && spotify && (
        <div className={`mc-voxel-panel ${spotifyGlassClass} p-3 flex items-center gap-3`}>
          <span className="mc-item-frame-mini w-12 h-12 shrink-0" data-size="sm">
            <SafeImage
              src={spotify.albumArtUrl}
              alt=""
              fallbackLabel={spotify.trackName}
              fallbackIcon={<Disc className="w-5 h-5 text-[var(--ink-on-dusk)]" aria-hidden="true" />}
              className="w-full h-full rounded-[2px] object-cover"
            />
          </span>

          <div className="min-w-0 flex-1">
            <p className="mc-mono m-0 flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[var(--mc-diamond)]">
              <ChalkPlatformIcon name="spotify" className="w-3.5 h-3.5 shrink-0" />
              <span>{copy.spotifyLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{spotify.isPlaying ? copy.spotifyNowPlaying : copy.spotifyRecentlyPlayed}</span>
            </p>

            {safeTrackUrl ? (
              <a
                href={safeTrackUrl}
                target="_blank"
                rel="noopener noreferrer me"
                className="inline-flex items-center gap-1.5 min-h-11 max-w-full text-sm font-semibold text-[var(--chalk-white)] hover:text-[var(--mc-diamond)] underline-offset-4 hover:underline"
              >
                {trackText}
                <ChalkExternalIcon className="w-3.5 h-3.5 shrink-0 text-[var(--chalk-faint)]" aria-hidden="true" />
              </a>
            ) : (
              <p className="m-0 min-h-11 flex items-center gap-1.5 text-sm font-semibold text-[var(--chalk-white)]">
                {trackText}
              </p>
            )}
          </div>
        </div>
      )}

      {showGithub && github && (
        <div className={`mc-voxel-panel ${githubGlassClass} p-3.5 flex flex-col gap-2.5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span aria-hidden="true" data-size="xs" className="mc-item-frame-mini w-8 h-8 text-[var(--ink-on-dusk)]">
                <ChalkPlatformIcon name="github" className="w-4 h-4 shrink-0" />
              </span>
              <span className="mc-mono text-xs uppercase tracking-wider text-[var(--mc-emerald)]">
                {copy.githubLabel}
              </span>
              <span className="text-xs text-[var(--chalk-faint)] truncate">@{github.username}</span>
            </div>

            {safeProfileUrl && (
              <a
                href={safeProfileUrl}
                target="_blank"
                rel="noopener noreferrer me"
                className="inline-flex items-center gap-1 min-h-11 min-w-11 px-2.5 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-xs font-medium text-[var(--chalk-white)] hover:border-[var(--mc-emerald)] hover:text-[var(--mc-emerald)]"
              >
                <span>{copy.githubViewProfile}</span>
                <ChalkExternalIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--chalk-dust)]">
            <span className="mc-tabular inline-flex items-center gap-1 px-2 py-1 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-tile)] text-[var(--chalk-white)]">
              <span>{copy.githubRepos}:</span>
              <strong className="mc-mono">{github.publicRepos}</strong>
            </span>
            {github.topLanguages.slice(0, 4).map((lang) => (
              <span
                key={lang}
                className="mc-mono px-2 py-1 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-board)] text-[var(--chalk-dust)]"
              >
                {lang}
              </span>
            ))}
          </div>

          {github.repos.length > 0 && (
            <ul className="m-0 p-0 list-none flex flex-col gap-1.5">
              {github.repos.slice(0, 3).map((repo) => {
                const safeRepoUrl = sanitizeExternalUrl(repo.url);
                const repoMeta = (
                  <>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-[var(--chalk-white)] truncate">{repo.name}</span>
                      {repo.description && <span className="block text-xs text-[var(--chalk-dust)] truncate">{repo.description}</span>}
                    </span>
                    <span className="mc-tabular mc-mono inline-flex items-center gap-1 text-xs text-[var(--mc-torch)] shrink-0">
                      <Star className="w-3.5 h-3.5" weight="fill" aria-hidden="true" />
                      <span>{repo.stars}</span>
                      <span className="sr-only">{copy.githubStars}</span>
                    </span>
                  </>
                );

                return (
                  <li key={repo.name}>
                    {safeRepoUrl ? (
                      <a href={safeRepoUrl} target="_blank" rel="noopener noreferrer me" className="flex items-center justify-between gap-3 min-h-11 px-2.5 py-1.5 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-board)] hover:border-[var(--mc-emerald)] transition-colors">
                        {repoMeta}
                      </a>
                    ) : (
                      <div className="flex items-center justify-between gap-3 min-h-11 px-2.5 py-1.5 rounded-[var(--radius-voxel)] border border-[var(--chalk-line)] bg-[var(--chalk-board)]">
                        {repoMeta}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
