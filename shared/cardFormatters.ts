export function formatCountdown(
  isoDate: string,
  now: Date = new Date(),
): { isPast: boolean; label: string } {
  const targetMs = Date.parse(isoDate);
  if (Number.isNaN(targetMs)) {
    return { isPast: false, label: 'Invalid date' };
  }

  const nowMs = Number.isNaN(now.getTime()) ? Date.now() : now.getTime();
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { isPast: true, label: 'Started' };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return { isPast: false, label: `${days}d ${hours}h ${minutes}m ${seconds}s` };
  if (hours > 0) return { isPast: false, label: `${hours}h ${minutes}m ${seconds}s` };
  return { isPast: false, label: `${minutes}m ${seconds}s` };
}
