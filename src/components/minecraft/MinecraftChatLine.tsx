import type { PublicSurface } from '../../lib/apiClient';

export type MinecraftChatMode = 'playing' | 'unlock';

export interface MinecraftChatLineProps {
  sender: string;
  mode: MinecraftChatMode;
  surface: PublicSurface;
  playingMessage: string;
  unlockMessage: string;
  totemLabel: string;
}

/**
 * Authentic bottom-left Minecraft in-game chat strip (`[Sender] Message`) floating
 * just above the HUD hotbar, highlighting the Totem of Undying mute shortcut.
 */
export function MinecraftChatLine({
  sender,
  mode,
  surface,
  playingMessage,
  unlockMessage,
  totemLabel,
}: MinecraftChatLineProps) {
  if (surface === 'work') {
    return null;
  }

  const template = mode === 'unlock' ? unlockMessage : playingMessage;
  const [before, after] = template.split('{totem}');

  return (
    <div
      role="status"
      aria-live="polite"
      data-minecraft-chat={mode}
      className="mc-chat-bar fixed left-3 sm:left-5 bottom-[7.3rem] sm:bottom-[8.2rem] z-35 pointer-events-none max-w-[min(460px,calc(100vw-24px))] px-3 py-1.5 mc-mono text-xs sm:text-[13px] leading-snug"
    >
      <span className="font-semibold text-[var(--mc-gold-heart-pastel)]">[{sender}]</span>{' '}
      <span>{before}</span>
      {after !== undefined && (
        <>
          <span className="font-semibold text-[var(--mc-gold-heart-pastel)]">{totemLabel}</span>
          <span>{after}</span>
        </>
      )}
    </div>
  );
}
