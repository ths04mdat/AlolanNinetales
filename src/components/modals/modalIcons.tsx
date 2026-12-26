import type { AriaAttributes } from 'react';

export interface ModalIconProps {
  className?: string;
  size?: number | string;
  weight?: string;
  'aria-hidden'?: AriaAttributes['aria-hidden'];
}

export function LinkedinLogo({
  className,
  size,
  'aria-hidden': ariaHidden = true,
}: ModalIconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden={ariaHidden}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
      <circle cx="8" cy="8.2" r="0.8" fill="currentColor" stroke="none" />
      <path d="M8 10.8v5.7M11.6 16.5v-5.7M11.6 13c0-1.5 1.1-2.3 2.4-2.3 1.4 0 2.3.9 2.3 2.4v3.4" />
    </svg>
  );
}

export function ShieldCheck({
  className,
  size,
  'aria-hidden': ariaHidden = true,
}: ModalIconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden={ariaHidden}>
      <path d="M12 3.2l7 2.8v5.5c0 4.5-3 7.8-7 9.3-4-1.5-7-4.8-7-9.3V6l7-2.8Z" />
      <path d="M8.8 12.1l2.2 2.2 4.3-4.3" />
    </svg>
  );
}

export function WarningCircle({
  className,
  size,
  'aria-hidden': ariaHidden = true,
}: ModalIconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden={ariaHidden}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v4.5" />
      <circle cx="12" cy="16" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function WhatsappLogo({
  className,
  size,
  'aria-hidden': ariaHidden = true,
}: ModalIconProps) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden={ariaHidden}>
      <path d="M12 3.8a8.2 8.2 0 0 0-7.1 12.3L3.8 20.2l4.2-1.1A8.2 8.2 0 1 0 12 3.8Z" />
      <path d="M9.4 9.1c.2-.3.5-.3.8-.3l.7 1.6-.6.7c.4.8 1.1 1.5 2 2l.7-.6 1.6.7c0 .4-.1.7-.4.9-.9.6-2.4.2-3.9-1.3s-1.9-3-1-3.7Z" />
    </svg>
  );
}
