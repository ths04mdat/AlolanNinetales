import { describe, it, expect } from 'vitest';
import {
  detectSmartEmbed,
  inspectFileUrl,
  generateVCard,
  generateIcsCalendar,
  buildShareTargets,
  formatCountdown,
} from './contentUtils';

describe('detectSmartEmbed', () => {
  it('converts Spotify playlist, track, and existing embed URLs with tracking params stripped', () => {
    expect(
      detectSmartEmbed('https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR?si=abc123'),
    ).toEqual({
      provider: 'spotify',
      embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
      providerLabel: 'Spotify',
    });

    expect(
      detectSmartEmbed('https://open.spotify.com/intl-vi/track/3n3Ppam7vgaVa1iaRUc9Lp?si=xyz'),
    ).toEqual({
      provider: 'spotify',
      embedUrl: 'https://open.spotify.com/embed/track/3n3Ppam7vgaVa1iaRUc9Lp',
      providerLabel: 'Spotify',
    });

    expect(
      detectSmartEmbed('https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR'),
    ).toEqual({
      provider: 'spotify',
      embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
      providerLabel: 'Spotify',
    });
  });

  it('converts YouTube short, watch, and playlist URLs to embed URLs', () => {
    expect(detectSmartEmbed('https://youtu.be/VQatEI8ZiW8')).toEqual({
      provider: 'youtube',
      embedUrl: 'https://www.youtube.com/embed/VQatEI8ZiW8',
      providerLabel: 'YouTube',
    });

    expect(detectSmartEmbed('https://www.youtube.com/watch?v=VQatEI8ZiW8&feature=share')).toEqual({
      provider: 'youtube',
      embedUrl: 'https://www.youtube.com/embed/VQatEI8ZiW8',
      providerLabel: 'YouTube',
    });

    expect(detectSmartEmbed('https://youtube.com/playlist?list=PL123')).toEqual({
      provider: 'youtube',
      embedUrl: 'https://www.youtube.com/embed/videoseries?list=PL123',
      providerLabel: 'YouTube',
    });
  });

  it('converts Vimeo, SoundCloud, Apple Music, Figma, Google Maps, and CodePen URLs', () => {
    expect(detectSmartEmbed('https://vimeo.com/76979871')).toEqual({
      provider: 'vimeo',
      embedUrl: 'https://player.vimeo.com/video/76979871',
      providerLabel: 'Vimeo',
    });

    const soundcloud = detectSmartEmbed('https://soundcloud.com/artist/track-name');
    expect(soundcloud?.provider).toBe('soundcloud');
    expect(soundcloud?.providerLabel).toBe('SoundCloud');
    expect(soundcloud?.embedUrl).toContain('https://w.soundcloud.com/player/?url=');
    expect(soundcloud?.embedUrl).toContain(
      encodeURIComponent('https://soundcloud.com/artist/track-name'),
    );

    expect(
      detectSmartEmbed('https://music.apple.com/vn/album/sample-album/1234567890'),
    ).toEqual({
      provider: 'apple-music',
      embedUrl: 'https://embed.music.apple.com/vn/album/sample-album/1234567890',
      providerLabel: 'Apple Music',
    });

    const figma = detectSmartEmbed('https://www.figma.com/file/abc123/Design-System');
    expect(figma?.provider).toBe('figma');
    expect(figma?.providerLabel).toBe('Figma');
    expect(figma?.embedUrl).toContain('https://www.figma.com/embed?embed_host=share&url=');

    const maps = detectSmartEmbed('https://www.google.com/maps?q=Ho+Chi+Minh+City');
    expect(maps?.provider).toBe('google-maps');
    expect(maps?.providerLabel).toBe('Google Maps');
    expect(maps?.embedUrl).toContain('output=embed');

    expect(detectSmartEmbed('https://codepen.io/alolan/pen/abCdEf')).toEqual({
      provider: 'codepen',
      embedUrl: 'https://codepen.io/alolan/embed/abCdEf?default-tab=result',
      providerLabel: 'CodePen',
    });
  });

  it('falls back to generic web embed for safe external https URLs', () => {
    expect(detectSmartEmbed('https://example.com/showcase/demo')).toEqual({
      provider: 'web',
      embedUrl: 'https://example.com/showcase/demo',
      providerLabel: 'Web',
    });
  });

  it('returns null for unsafe, non-HTTP(S), or malformed URLs', () => {
    expect(detectSmartEmbed('javascript:alert(1)')).toBeNull();
    expect(detectSmartEmbed('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(detectSmartEmbed('vbscript:msgbox(1)')).toBeNull();
    expect(detectSmartEmbed('mailto:user@example.com')).toBeNull();
    expect(detectSmartEmbed('./assets/files/doc.pdf')).toBeNull();
    expect(detectSmartEmbed('//evil.example/embed')).toBeNull();
    expect(detectSmartEmbed('not a url')).toBeNull();
    expect(detectSmartEmbed('')).toBeNull();
  });
});

describe('inspectFileUrl', () => {
  it('detects PDF, audio, video, image, text, and download file types', () => {
    expect(
      inspectFileUrl('https://iigvietnam.com/wp-content/uploads/2023/05/DSTS-dat-giai-W16.pdf'),
    ).toEqual({
      extension: 'pdf',
      badge: 'PDF',
      previewKind: 'pdf',
      fileName: 'DSTS-dat-giai-W16.pdf',
    });

    expect(inspectFileUrl('./assets/files/track.mp3?download=1')).toEqual({
      extension: 'mp3',
      badge: 'MP3',
      previewKind: 'audio',
      fileName: 'track.mp3',
    });

    expect(inspectFileUrl('https://cdn.example.com/clips/intro.mp4')).toEqual({
      extension: 'mp4',
      badge: 'MP4',
      previewKind: 'video',
      fileName: 'intro.mp4',
    });

    expect(inspectFileUrl('./assets/media/cover.webp')).toEqual({
      extension: 'webp',
      badge: 'WEBP',
      previewKind: 'image',
      fileName: 'cover.webp',
    });

    expect(inspectFileUrl('./assets/files/notes.md')).toEqual({
      extension: 'md',
      badge: 'MD',
      previewKind: 'text',
      fileName: 'notes.md',
    });

    expect(inspectFileUrl('./assets/files/readme.txt')).toEqual({
      extension: 'txt',
      badge: 'TXT',
      previewKind: 'text',
      fileName: 'readme.txt',
    });

    expect(inspectFileUrl('https://example.com/resume.docx')).toEqual({
      extension: 'docx',
      badge: 'DOCX',
      previewKind: 'download',
      fileName: 'resume.docx',
    });

    expect(inspectFileUrl('https://example.com/bundle.zip')).toEqual({
      extension: 'zip',
      badge: 'ZIP',
      previewKind: 'download',
      fileName: 'bundle.zip',
    });
  });

  it('honors explicit FileMeta overrides', () => {
    expect(
      inspectFileUrl('https://example.com/download?id=42', {
        fileName: 'Hồ-sơ-Minh-Đạt.pdf',
        extension: '.pdf',
        previewKind: 'pdf',
      }),
    ).toEqual({
      extension: 'pdf',
      badge: 'PDF',
      previewKind: 'pdf',
      fileName: 'Hồ-sơ-Minh-Đạt.pdf',
    });
  });

  it('does not treat domain hostnames or TLDs as filenames or extensions on root URLs', () => {
    for (const rootUrl of [
      'https://example.com',
      'https://example.com/',
      'https://readme.md/',
    ]) {
      expect(inspectFileUrl(rootUrl)).toEqual({
        extension: '',
        badge: 'FILE',
        previewKind: 'download',
        fileName: 'file',
      });
    }
  });
});

describe('generateVCard', () => {
  it('produces valid RFC 2426 vCard 3.0 preserving Vietnamese UTF-8 and escaping special characters', () => {
    const vcf = generateVCard(
      {
        name: 'Minh Đạt',
        role: 'Kỹ sư phần mềm, UI/UX',
        org: 'Alolan Ninetales; Studio, Inc.',
        email: 'minhdat@example.com',
        phone: '+84 90 123 4567',
        website: 'https://github.com/mdatths04',
        note: 'Ghi chú: chào bạn, hãy liên hệ;\nDòng thứ hai\\cuối',
      },
      'Fallback Name',
    );

    const lines = vcf.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCARD');
    expect(lines[1]).toBe('VERSION:3.0');
    expect(lines[lines.length - 1]).toBe('END:VCARD');

    expect(vcf).toContain('FN:Minh Đạt');
    expect(vcf).toContain('TITLE:Kỹ sư phần mềm\\, UI/UX');
    expect(vcf).toContain('ORG:Alolan Ninetales\\; Studio\\, Inc.');
    expect(vcf).toContain('EMAIL;TYPE=INTERNET:minhdat@example.com');
    expect(vcf).toContain('TEL;TYPE=CELL:+84 90 123 4567');
    expect(vcf).toContain('URL:https://github.com/mdatths04');
    expect(vcf).toContain(
      'NOTE:Ghi chú: chào bạn\\, hãy liên hệ\\;\\nDòng thứ hai\\\\cuối',
    );
  });

  it('uses fallbackName when contact.name is absent and omits unsafe websites', () => {
    const vcf = generateVCard(
      {
        website: 'javascript:alert(1)',
      },
      'Minh Đạt',
    );
    expect(vcf).toContain('FN:Minh Đạt');
    expect(vcf).not.toContain('javascript:');
    expect(vcf).not.toContain('URL:');
  });
});

describe('generateIcsCalendar', () => {
  it('produces valid RFC 5545 calendar with UTC timestamps, Vietnamese UTF-8, and proper escaping', () => {
    const ics = generateIcsCalendar(
      {
        startIso: '2026-12-24T12:00:00Z',
        endIso: '2026-12-24T14:30:00Z',
        location: 'Quận 1, TP. Hồ Chí Minh; Việt Nam',
        description: 'Buổi gặp mặt cuối năm, nhớ mang quà;\nHẹn gặp lại!',
      },
      'Gặp mặt Giáng Sinh, Minh Đạt; 2026',
    );

    const lines = ics.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('PRODID:-//ToQGer Rainbow Line//BioLink//EN');
    expect(ics).toContain('@toqger-rainbow-line.local');
    expect(lines).toContain('BEGIN:VEVENT');
    expect(lines).toContain('DTSTART:20261224T120000Z');
    expect(lines).toContain('DTEND:20261224T143000Z');
    expect(lines).toContain('SUMMARY:Gặp mặt Giáng Sinh\\, Minh Đạt\\; 2026');
    expect(lines).toContain('LOCATION:Quận 1\\, TP. Hồ Chí Minh\\; Việt Nam');
    expect(lines).toContain(
      'DESCRIPTION:Buổi gặp mặt cuối năm\\, nhớ mang quà\\;\\nHẹn gặp lại!',
    );
    expect(lines).toContain('END:VEVENT');
    expect(lines[lines.length - 1]).toBe('END:VCALENDAR');
  });

  it('defaults DTEND to 1 hour after DTSTART when endIso is omitted', () => {
    const ics = generateIcsCalendar(
      {
        startIso: '2026-12-24T19:00:00+07:00',
      },
      'Acoustic Night',
    );
    expect(ics).toContain('DTSTART:20261224T120000Z');
    expect(ics).toContain('DTEND:20261224T130000Z');
  });
});

describe('buildShareTargets', () => {
  it('builds all expected share targets with properly encoded URLs and safe messenger handling', () => {
    const url = 'https://mdatths04.github.io/AlolanNinetales/?ref=bio';
    const title = 'Minh Đạt — Alolan Ninetales';
    const targets = buildShareTargets(url, title);

    expect(targets.map((t) => t.label)).toEqual([
      'Copy link',
      'X',
      'Facebook',
      'WhatsApp',
      'LinkedIn',
      'Messenger',
      'Telegram',
      'Email',
    ]);

    const copy = targets.find((t) => t.id === 'copy');
    expect(copy).toEqual({
      id: 'copy',
      label: 'Copy link',
      href: null,
      action: 'copy',
    });

    const messenger = targets.find((t) => t.id === 'messenger');
    expect(messenger).toEqual({
      id: 'messenger',
      label: 'Messenger',
      href: null,
      action: 'messenger',
    });

    const encodedUrl = encodeURIComponent(url);
    const encodedTitle = encodeURIComponent(title);

    const x = targets.find((t) => t.id === 'x');
    expect(x?.action).toBe('link');
    expect(x?.href).toContain(encodedUrl);
    expect(x?.href).toContain(encodedTitle);

    const fb = targets.find((t) => t.id === 'facebook');
    expect(fb?.href).toBe(`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`);

    const wa = targets.find((t) => t.id === 'whatsapp');
    expect(wa?.href).toContain(encodedUrl);

    const li = targets.find((t) => t.id === 'linkedin');
    expect(li?.href).toBe(
      `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    );

    const tg = targets.find((t) => t.id === 'telegram');
    expect(tg?.href).toBe(
      `https://t.me/share/url?url=${encodedUrl}&text=${encodedTitle}`,
    );

    const email = targets.find((t) => t.id === 'email');
    expect(email?.href).toContain('mailto:?subject=');
    expect(email?.href).toContain(encodedTitle);
    expect(email?.href).toContain(encodedUrl);
  });
});

describe('formatCountdown', () => {
  it('formats future dates and marks past dates as isPast', () => {
    const now = new Date('2026-12-20T12:00:00Z');

    expect(formatCountdown('2026-12-23T15:30:00Z', now)).toEqual({
      isPast: false,
      label: '3d 3h 30m',
    });

    expect(formatCountdown('2026-12-20T14:05:00Z', now)).toEqual({
      isPast: false,
      label: '2h 5m',
    });

    expect(formatCountdown('2026-12-20T12:04:15Z', now)).toEqual({
      isPast: false,
      label: '4m 15s',
    });

    expect(formatCountdown('2026-12-20T11:59:00Z', now)).toEqual({
      isPast: true,
      label: 'Event started',
    });
  });
});
