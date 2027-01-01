import type { AriaAttributes, ReactNode } from 'react';

export interface ChalkUiIconProps {
  className?: string;
  size?: number | string;
  weight?: string;
  'aria-hidden'?: AriaAttributes['aria-hidden'];
}

function makeIcon(renderChildren: (filled: boolean) => ReactNode) {
  return function ChalkUiIcon({
    className,
    size,
    weight,
    'aria-hidden': ariaHidden = true,
  }: ChalkUiIconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden={ariaHidden}
      >
        {renderChildren(weight === 'fill')}
      </svg>
    );
  };
}

export const ArrowUp = /*#__PURE__*/ makeIcon(() => <path d="M12 19V5M6 11l6-6 6 6" />);

export const ArrowUpRight = /*#__PURE__*/ makeIcon(() => <path d="M7 17L17 7M9 7h8v8" />);

export const CalendarPlus = /*#__PURE__*/ makeIcon(() => (
  <>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
    <path d="M8 3v4M16 3v4M3.5 9.5h17M12 12.5v5M9.5 15h5" />
  </>
));

export const CaretLeft = /*#__PURE__*/ makeIcon(() => <path d="M15 6l-6 6 6 6" />);

export const CaretRight = /*#__PURE__*/ makeIcon(() => <path d="M9 6l6 6-6 6" />);

export const Check = /*#__PURE__*/ makeIcon(() => <path d="M5 12.5l4.5 4.5L19 7.5" />);

export const Copy = /*#__PURE__*/ makeIcon(() => (
  <>
    <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
    <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" />
  </>
));

export const DotsThreeVertical = /*#__PURE__*/ makeIcon(() => (
  <>
    <circle cx="12" cy="6" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="12" cy="18" r="1.2" fill="currentColor" stroke="none" />
  </>
));

export const DownloadSimple = /*#__PURE__*/ makeIcon(() => (
  <path d="M12 4.5v10.5M7.5 10.5L12 15l4.5-4.5M5 19h14" />
));

export const Export = /*#__PURE__*/ makeIcon(() => (
  <path d="M13.5 5H19v5.5M19 5l-8.5 8.5M19 14v4a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18V6.5A1.5 1.5 0 0 1 6.5 5H10" />
));

export const Globe = /*#__PURE__*/ makeIcon(() => (
  <>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.8 12h16.4M12 3.5c2.4 2.4 3.6 5.2 3.6 8.5s-1.2 6.1-3.6 8.5c-2.4-2.4-3.6-5.2-3.6-8.5s1.2-6.1 3.6-8.5Z" />
  </>
));

export const IdentificationCard = /*#__PURE__*/ makeIcon(() => (
  <>
    <rect x="3" y="5.5" width="18" height="13" rx="2" />
    <circle cx="8.8" cy="11" r="1.9" />
    <path d="M6 15.6c.6-1.4 1.6-2 2.8-2s2.2.6 2.8 2M14 10h4M14 13.5h3" />
  </>
));

export const Link = /*#__PURE__*/ makeIcon(() => (
  <path d="M10 14l4-4M8.5 16.5l-1 1a3.2 3.2 0 0 1-4.5-4.5l2.5-2.5a3.2 3.2 0 0 1 4.5 0M15.5 7.5l1-1a3.2 3.2 0 0 1 4.5 4.5l-2.5 2.5a3.2 3.2 0 0 1-4.5 0" />
));

export const Lock = /*#__PURE__*/ makeIcon(() => (
  <>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
    <path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" />
  </>
));

export const MapPin = /*#__PURE__*/ makeIcon(() => (
  <>
    <path d="M12 20.5s6.5-5.6 6.5-10.5a6.5 6.5 0 1 0-13 0c0 4.9 6.5 10.5 6.5 10.5Z" />
    <circle cx="12" cy="10" r="2.2" />
  </>
));

export const Play = /*#__PURE__*/ makeIcon((filled) => (
  <polygon points="8,5.8 18.2,12 8,18.2" fill={filled ? 'currentColor' : 'none'} />
));

export const QrCode = /*#__PURE__*/ makeIcon(() => (
  <>
    <rect x="4" y="4" width="6" height="6" rx="1" />
    <rect x="14" y="4" width="6" height="6" rx="1" />
    <rect x="4" y="14" width="6" height="6" rx="1" />
    <path d="M14.5 14.5h2v2M19.5 14.5v5h-5" />
  </>
));

export const SealCheck = /*#__PURE__*/ makeIcon((filled) => (
  <>
    <path
      d="M12 3l2.2 1.8 2.8-.2 1 2.6 2.4 1.6-.6 2.7.6 2.7-2.4 1.6-1 2.6-2.8-.2L12 21l-2.2-1.8-2.8.2-1-2.6-2.4-1.6.6-2.7-.6-2.7 2.4-1.6 1-2.6 2.8.2Z"
      fill={filled ? 'currentColor' : 'none'}
      stroke={filled ? 'none' : 'currentColor'}
    />
    <path
      d="M8.8 12.2l2.2 2.2 4.4-4.4"
      stroke={filled ? 'var(--chalk-on-accent)' : 'currentColor'}
    />
  </>
));

export const ShareNetwork = /*#__PURE__*/ makeIcon(() => (
  <>
    <circle cx="6.2" cy="12" r="2.4" />
    <circle cx="17.8" cy="6.2" r="2.4" />
    <circle cx="17.8" cy="17.8" r="2.4" />
    <path d="M8.4 10.9l7.2-3.6M8.4 13.1l7.2 3.6" />
  </>
));

export const SpeakerHigh = /*#__PURE__*/ makeIcon(() => (
  <>
    <path d="M5 9.5h3.5l4.5-4v13l-4.5-4H5z" />
    <path d="M16 9a4.2 4.2 0 0 1 0 6M18.6 6.5a7.6 7.6 0 0 1 0 11" />
  </>
));

export const SpeakerSlash = /*#__PURE__*/ makeIcon(() => (
  <>
    <path d="M5 9.5h3.5l4.5-4v13l-4.5-4H5z" />
    <path d="M16 9.5l5 5M21 9.5l-5 5" />
  </>
));

export const X = /*#__PURE__*/ makeIcon(() => <path d="M6 6l12 12M18 6L6 18" />);
