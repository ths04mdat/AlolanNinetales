import { describe, expect, it } from 'vitest';
import {
  buildShareTargets,
  detectSmartEmbed,
  formatCountdown,
  generateIcsCalendar,
  generateVCard,
  inspectFileUrl,
} from '../contentUtils';

describe('shared/contentUtils: detectSmartEmbed', () => {
  it('rejects unsafe schemes, mailto/tel, and malformed URLs', () => {
    expect(detectSmartEmbed('javascript:alert(1)')).toBeNull();
    expect(detectSmartEmbed('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(detectSmartEmbed('mailto:contact@ths04.id.vn')).toBeNull();
    expect(detectSmartEmbed('tel:+84123456789')).toBeNull();
    expect(detectSmartEmbed('//evil.example/embed')).toBeNull();
    expect(detectSmartEmbed('')).toBeNull();
  });

  it('detects all 8 trusted providers with strict sandbox and least-privilege allow', () => {
    const trustedSandbox = 'allow-scripts allow-same-origin allow-popups allow-presentation';

    const spotify = detectSmartEmbed('https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR?si=abc');
    expect(spotify).toMatchObject({
      provider: 'spotify',
      providerLabel: 'Spotify',
      embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
      sandbox: trustedSandbox,
    });
    expect(spotify?.allow).toContain('encrypted-media');

    const ytWatch = detectSmartEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    expect(ytWatch).toMatchObject({
      provider: 'youtube',
      providerLabel: 'YouTube',
      embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
      sandbox: trustedSandbox,
    });

    const ytShort = detectSmartEmbed('https://youtu.be/dQw4w9WgXcQ');
    expect(ytShort?.embedUrl).toBe('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

    const ytPlaylist = detectSmartEmbed('https://youtube.com/playlist?list=PLKbdNhcZupNOQKh0SsXVhn1m6VMlJsdyf');
    expect(ytPlaylist?.embedUrl).toBe(
      'https://www.youtube-nocookie.com/embed/videoseries?list=PLKbdNhcZupNOQKh0SsXVhn1m6VMlJsdyf',
    );

    const soundcloud = detectSmartEmbed('https://soundcloud.com/artist/track');
    expect(soundcloud?.provider).toBe('soundcloud');
    expect(soundcloud?.embedUrl).toContain('https://w.soundcloud.com/player/?url=');
    expect(soundcloud?.sandbox).toBe(trustedSandbox);
    expect(soundcloud?.allow).not.toContain('clipboard-write');

    const vimeo = detectSmartEmbed('https://vimeo.com/76979871');
    expect(vimeo).toMatchObject({
      provider: 'vimeo',
      providerLabel: 'Vimeo',
      embedUrl: 'https://player.vimeo.com/video/76979871',
      sandbox: trustedSandbox,
    });

    const appleMusic = detectSmartEmbed('https://music.apple.com/us/album/example/123456');
    expect(appleMusic).toMatchObject({
      provider: 'apple-music',
      providerLabel: 'Apple Music',
      embedUrl: 'https://embed.music.apple.com/us/album/example/123456',
      sandbox: trustedSandbox,
    });

    const figma = detectSmartEmbed('https://www.figma.com/file/abc123/Design-System');
    expect(figma?.provider).toBe('figma');
    expect(figma?.embedUrl).toContain('https://www.figma.com/embed');
    expect(figma?.sandbox).toBe(trustedSandbox);
    expect(figma?.allow).toBe('fullscreen');

    const maps = detectSmartEmbed('https://www.google.com/maps/place/Hanoi');
    expect(maps?.provider).toBe('google-maps');
    expect(maps?.embedUrl).toContain('output=embed');
    expect(maps?.sandbox).toBe(trustedSandbox);

    const codepen = detectSmartEmbed('https://codepen.io/ths04/pen/abcdef');
    expect(codepen).toMatchObject({
      provider: 'codepen',
      providerLabel: 'CodePen',
      embedUrl: 'https://codepen.io/ths04/embed/abcdef?default-tab=result',
      sandbox: trustedSandbox,
      allow: 'fullscreen',
    });
  });

  it('assigns strict sandbox and strips clipboard-write for generic web and spoofed hosts', () => {
    const generic = detectSmartEmbed('https://example.org/embed');
    expect(generic).toMatchObject({
      provider: 'web',
      embedUrl: 'https://example.org/embed',
      sandbox: 'allow-scripts allow-popups',
      allow: '',
    });

    const spoofed = detectSmartEmbed('https://open.spotify.com.evil.example/playlist/123');
    expect(spoofed?.provider).toBe('web');
    expect(spoofed?.sandbox).toBe('allow-scripts allow-popups');
    expect(spoofed?.allow).toBe('');
  });
});

describe('shared/contentUtils: generateVCard', () => {
  it('generates RFC 2426 vCard 3.0 with CRLF, UTF-8, and proper escaping', () => {
    const vcf = generateVCard(
      {
        fullName: 'Minh Đạt',
        email: 'contact@ths04.id.vn',
        phone: '+84 912 345 678',
        organization: 'HowDidWeGetHere; Lab, Inc.',
        role: 'Chemistry Student & Builder',
        location: 'Hanoi, Vietnam',
        website: 'https://ths04.id.vn',
        note: 'Line 1\nLine 2; semi, comma\\slash',
      },
      'Fallback Name',
    );

    expect(vcf).toContain('\r\n');
    expect(vcf.startsWith('BEGIN:VCARD\r\nVERSION:3.0\r\n')).toBe(true);
    expect(vcf).toContain('FN:Minh Đạt\r\n');
    expect(vcf).toContain('N:Đạt;Minh;;;\r\n');
    expect(vcf).toContain('EMAIL;TYPE=INTERNET:contact@ths04.id.vn\r\n');
    expect(vcf).toContain('TEL;TYPE=CELL:+84 912 345 678\r\n');
    expect(vcf).toContain('ORG:HowDidWeGetHere\\; Lab\\, Inc.\r\n');
    expect(vcf).toContain('URL:https://ths04.id.vn\r\n');
    expect(vcf).toContain('NOTE:Line 1\\nLine 2\\; semi\\, comma\\\\slash\r\n');
    expect(vcf.trimEnd().endsWith('END:VCARD')).toBe(true);
  });

  it('uses fallbackName when fullName is blank', () => {
    const vcf = generateVCard({ fullName: '   ' }, 'Minh Đạt');
    expect(vcf).toContain('FN:Minh Đạt\r\n');
  });
});

describe('shared/contentUtils: generateIcsCalendar', () => {
  it('generates RFC 5545 .ics calendar with ths04.id.vn branding, UTC formatting, and escaping', () => {
    const ics = generateIcsCalendar(
      {
        startsAt: '2027-01-01T12:00:00Z',
        venue: 'Hanoi, Lab; Room 2',
        rsvpUrl: 'https://ths04.id.vn/launch',
      },
      'Launch Day; v3, Ready',
    );

    expect(ics).toContain('\r\n');
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('PRODID:-//HowDidWeGetHere//ths04.id.vn//EN\r\n');
    expect(ics).toContain('@ths04.id.vn\r\n');
    expect(ics).toContain('DTSTART:20270101T120000Z\r\n');
    expect(ics).toContain('DTEND:20270101T130000Z\r\n');
    expect(ics).toContain('SUMMARY:Launch Day\\; v3\\, Ready\r\n');
    expect(ics).toContain('LOCATION:Hanoi\\, Lab\\; Room 2\r\n');
    expect(ics).toContain('URL:https://ths04.id.vn/launch\r\n');
    expect(ics).toContain('END:VEVENT\r\nEND:VCALENDAR');
  });

  it('uses explicit endsAt when valid and throws on invalid startsAt', () => {
    const ics = generateIcsCalendar(
      {
        startsAt: '2027-01-01T12:00:00Z',
        endsAt: '2027-01-01T15:30:00Z',
      },
      'Workshop',
    );
    expect(ics).toContain('DTEND:20270101T153000Z\r\n');

    expect(() => generateIcsCalendar({ startsAt: 'not-a-date' }, 'Broken')).toThrow();
  });
});

describe('shared/contentUtils: formatCountdown', () => {
  it('handles invalid, past, and future dates cleanly', () => {
    const now = new Date('2027-01-01T12:00:00Z');
    expect(formatCountdown('invalid-date', now)).toEqual({
      isPast: false,
      label: 'Invalid date',
    });
    expect(formatCountdown('2027-01-01T11:59:59Z', now)).toEqual({
      isPast: true,
      label: 'Started',
    });
    expect(formatCountdown('2027-01-01T12:00:00Z', now)).toEqual({
      isPast: true,
      label: 'Started',
    });
    expect(formatCountdown('2027-01-03T15:04:05Z', now)).toEqual({
      isPast: false,
      label: '2d 3h 4m 5s',
    });
    expect(formatCountdown('2027-01-01T14:05:09Z', now)).toEqual({
      isPast: false,
      label: '2h 5m 9s',
    });
    expect(formatCountdown('2027-01-01T12:07:08Z', now)).toEqual({
      isPast: false,
      label: '7m 8s',
    });
  });
});

describe('shared/contentUtils: buildShareTargets', () => {
  it('rejects unsafe or non-http URLs and builds sanitized targets for valid links', () => {
    expect(buildShareTargets('javascript:alert(1)', 'XSS')).toEqual([]);
    expect(buildShareTargets('mailto:contact@ths04.id.vn', 'Mail')).toEqual([]);

    const targets = buildShareTargets('https://ths04.id.vn/work', 'Minh Đạt · Work');
    expect(targets.map((t) => t.id)).toEqual([
      'x',
      'facebook',
      'whatsapp',
      'telegram',
      'reddit',
      'linkedin',
      'threads',
      'email',
    ]);
    const xTarget = targets.find((t) => t.id === 'x');
    expect(xTarget?.href).toContain(encodeURIComponent('https://ths04.id.vn/work'));
    expect(xTarget?.href).toContain(encodeURIComponent('Minh Đạt · Work'));
  });
});

describe('shared/contentUtils: inspectFileUrl', () => {
  it('inspects vault mode without exposing raw URLs', () => {
    const res = inspectFileUrl('', {
      mode: 'vault',
      fileName: 'Achievement Certificate (W16)',
      vaultDocId: 'achievement-w16',
      watermarkText: 'Viewed on ths04.id.vn',
      pageCount: 2,
    });
    expect(res).toMatchObject({
      mode: 'vault',
      isValid: true,
      safeUrl: null,
      fileName: 'Achievement Certificate (W16)',
      vaultDocId: 'achievement-w16',
      watermarkText: 'Viewed on ths04.id.vn',
      pageCount: 2,
    });

    const missingId = inspectFileUrl('', {
      mode: 'vault',
      fileName: 'Incomplete Vault',
    });
    expect(missingId.isValid).toBe(false);
  });

  it('inspects public download URLs and rejects unsafe schemes', () => {
    const pdf = inspectFileUrl('https://ths04.id.vn/media/Resume_2027.pdf');
    expect(pdf).toMatchObject({
      mode: 'download',
      isValid: true,
      safeUrl: 'https://ths04.id.vn/media/Resume_2027.pdf',
      fileName: 'Resume_2027.pdf',
      extension: 'pdf',
      kind: 'pdf',
      mimeType: 'application/pdf',
    });

    const mediaAsset = inspectFileUrl('/media/files/portfolio.zip', {
      mode: 'download',
      fileName: 'Portfolio Archive',
      sizeLabel: '4.2 MB',
    });
    expect(mediaAsset).toMatchObject({
      mode: 'download',
      isValid: true,
      safeUrl: '/media/files/portfolio.zip',
      fileName: 'Portfolio Archive',
      extension: 'zip',
      kind: 'archive',
      sizeLabel: '4.2 MB',
    });

    const unsafe = inspectFileUrl('javascript:alert(1)');
    expect(unsafe.isValid).toBe(false);
    expect(unsafe.safeUrl).toBeNull();
  });
});
