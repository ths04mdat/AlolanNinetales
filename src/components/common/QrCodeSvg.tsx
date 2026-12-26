import { useEffect, useState } from 'react';

export interface QrCodeSvgProps {
  value: string;
  size?: number;
  ariaLabel?: string;
  className?: string;
}

interface QrPathState {
  moduleCount: number;
  pathData: string;
}

const QUIET_MODULES = 4;

function buildQrPath(moduleCount: number, isDark: (row: number, col: number) => boolean): string {
  const parts: string[] = [];
  for (let row = 0; row < moduleCount; row += 1) {
    let col = 0;
    while (col < moduleCount) {
      if (!isDark(row, col)) {
        col += 1;
        continue;
      }
      const startCol = col;
      while (col < moduleCount && isDark(row, col)) {
        col += 1;
      }
      const runWidth = col - startCol;
      parts.push(`M${startCol},${row}h${runWidth}v1h-${runWidth}z`);
    }
  }
  return parts.join('');
}

/**
 * Dynamically imports `qrcode` and renders a pure React `<svg><path /></svg>`
 * inside a warm chalk quiet-zone without injecting raw HTML strings.
 */
export function QrCodeSvg({
  value,
  size = 192,
  ariaLabel,
  className = '',
}: QrCodeSvgProps) {
  const [qrState, setQrState] = useState<QrPathState | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);

    if (!value || value.trim().length === 0) {
      setQrState(null);
      return;
    }

    void import('qrcode')
      .then((mod) => {
        if (cancelled) {
          return;
        }
        const qrApi = (mod.default ?? mod) as {
          create: (
            text: string,
            options?: { errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H' },
          ) => {
            modules: { size: number; get(row: number, col: number): number };
          };
        };
        const matrix = qrApi.create(value, { errorCorrectionLevel: 'M' });
        const count = matrix.modules.size;
        const pathData = buildQrPath(count, (r, c) => Boolean(matrix.modules.get(r, c)));
        setQrState({ moduleCount: count, pathData });
      })
      .catch(() => {
        if (!cancelled) {
          setFailed(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [value]);

  const label = ariaLabel ?? `QR code for ${value}`;

  return (
    <div
      className={`inline-flex items-center justify-center p-3 rounded-[var(--radius-voxel)] bg-[var(--chalk-white)] text-[var(--chalk-on-accent)] border-[1.5px] border-[var(--chalk-border)] shadow-[4px_4px_0_var(--chalk-shadow-hard)] ${className}`.trim()}
    >
      {qrState ? (
        <svg
          width={size}
          height={size}
          viewBox={`-${QUIET_MODULES} -${QUIET_MODULES} ${qrState.moduleCount + QUIET_MODULES * 2} ${qrState.moduleCount + QUIET_MODULES * 2}`}
          shapeRendering="crispEdges"
          role="img"
          aria-label={label}
          className="block"
        >
          <path d={qrState.pathData} fill="currentColor" />
        </svg>
      ) : (
        <div
          style={{ width: size, height: size }}
          role="img"
          aria-label={label}
          aria-busy={!failed}
          className="flex items-center justify-center text-xs mc-mono text-[var(--chalk-on-accent)]"
        >
          {failed ? 'QR unavailable' : '…'}
        </div>
      )}
    </div>
  );
}
