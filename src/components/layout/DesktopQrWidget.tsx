import { QrCodeSvg } from '../common/QrCodeSvg';

export interface DesktopQrWidgetProps {
  url: string;
}

/**
 * Fixed bottom-right desktop QR widget (`hidden sm:flex`) allowing desktop visitors
 * to scan and open the bio-link immediately on mobile.
 */
export function DesktopQrWidget({ url }: DesktopQrWidgetProps) {
  return (
    <aside
      aria-label="View on mobile QR widget"
      className="fixed bottom-5 right-5 z-30 hidden sm:flex flex-col items-center gap-2 p-3 rounded-[22px] border border-[rgba(220,206,170,0.88)] bg-[rgba(255,253,245,0.9)] backdrop-blur-md shadow-[0_12px_32px_rgba(64,52,32,0.12)]"
    >
      <QrCodeSvg value={url} size={120} ariaLabel="View on mobile QR code" />
      <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
        View on mobile
      </span>
    </aside>
  );
}
