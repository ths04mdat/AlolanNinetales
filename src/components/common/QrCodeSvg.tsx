import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export interface QrCodeSvgProps {
  value: string;
  size?: number;
  ariaLabel?: string;
}

/**
 * Generates an inline SVG QR code on the client with zero external requests
 * and renders a soft Buttercream Aurora skeleton while generating or on empty input.
 */
export function QrCodeSvg({
  value,
  size = 120,
  ariaLabel = 'QR code',
}: QrCodeSvgProps) {
  const [svgMarkup, setSvgMarkup] = useState<string>('');
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    const trimmed = value.trim();
    if (!trimmed) {
      setSvgMarkup('');
      setHasError(false);
      return;
    }

    let cancelled = false;
    setHasError(false);

    QRCode.toString(trimmed, {
      type: 'svg',
      margin: 1,
      color: {
        dark: '#211B14',
        light: '#00000000',
      },
    })
      .then((svg) => {
        if (!cancelled) {
          setSvgMarkup(svg);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSvgMarkup('');
          setHasError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [value]);

  const dimensionStyle = { width: `${size}px`, height: `${size}px` };

  if (!value.trim() || hasError || !svgMarkup) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        data-qr-skeleton="true"
        style={dimensionStyle}
        className="rounded-2xl border border-[var(--color-border-default)] bg-gradient-to-br from-[var(--primitive-color-cream-100)] via-[var(--primitive-color-cream-50)] to-[var(--color-accent-butter)]/55 flex items-center justify-center p-3"
      >
        <div className="w-full h-full rounded-xl border border-dashed border-[rgba(182,165,120,0.6)]" />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      style={dimensionStyle}
      className="inline-flex items-center justify-center [&_svg]:w-full [&_svg]:h-full [&_svg]:block"
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}
