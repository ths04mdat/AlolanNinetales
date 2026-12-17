import { sanitizeExternalUrl } from '../../lib/configValidation';

export function isUrlInputInvalid(value: string | undefined, required = false): boolean {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return required;
  return sanitizeExternalUrl(trimmed) === null;
}

export interface UrlValidationHintProps {
  id?: string;
  value?: string;
  required?: boolean;
  allowContactSchemes?: boolean;
}

/**
 * Displays a concise inline `role="alert"` warning when a Studio URL field contains
 * an unsafe scheme, protocol-relative prefix, or missing protocol.
 */
export function UrlValidationHint({
  id,
  value,
  required = false,
  allowContactSchemes = false,
}: UrlValidationHintProps) {
  if (!isUrlInputInvalid(value, required)) return null;

  return (
    <p
      id={id}
      role="alert"
      className="mt-1 text-[11px] font-medium text-[#9B2C2C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-2.5 py-1"
    >
      {allowContactSchemes
        ? 'Enter a valid https://, http://, mailto:, tel:, or ./assets/... URL.'
        : 'Enter a valid https://, http://, or ./assets/... URL.'}
    </p>
  );
}
