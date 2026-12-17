import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { LinkItem } from '../../types/config';
import { ModalShell } from '../common/ModalShell';
import { PlatformIcon } from '../icons/BrandIcons';

export type CatalogCategory =
  | 'Suggested'
  | 'Commerce'
  | 'Social'
  | 'Media'
  | 'Contact'
  | 'Events'
  | 'Text'
  | 'View all';

export interface AddContentCatalogModalProps {
  isOpen: boolean;
  sectionTitle?: string;
  onSelectTemplate: (item: LinkItem) => void;
  onClose: () => void;
}

interface CatalogTemplate {
  key: string;
  name: string;
  description: string;
  category: Exclude<CatalogCategory, 'Suggested' | 'View all'>;
  suggested?: boolean;
  icon: string;
  keywords: string;
  build: () => Omit<LinkItem, 'id'>;
}

const CATALOG_CATEGORIES: readonly CatalogCategory[] = [
  'Suggested',
  'Commerce',
  'Social',
  'Media',
  'Contact',
  'Events',
  'Text',
  'View all',
];

let templateIdCounter = 0;

function nextTemplateItemId(): string {
  templateIdCounter += 1;
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `item-${globalThis.crypto.randomUUID().slice(0, 8)}`;
  }
  return `item-${Date.now().toString(36)}-${templateIdCounter}`;
}

function defaultFutureIso(): string {
  const future = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  future.setMinutes(0, 0, 0);
  return future.toISOString();
}

const CATALOG_TEMPLATES: readonly CatalogTemplate[] = [
  {
    key: 'website-link',
    name: 'Website Link',
    description: 'Any website URL, portfolio, blog, or custom deep link',
    category: 'Social',
    suggested: true,
    icon: 'globe',
    keywords: 'url website link web custom',
    build: () => ({
      title: 'Website Link',
      url: 'https://example.com',
      displayMode: 'classic',
      contentType: 'link',
      actionType: 'link',
      icon: 'globe',
    }),
  },
  {
    key: 'spotify-embed',
    name: 'Spotify Music / Playlist',
    description: 'Interactive Spotify track, album, or playlist player modal',
    category: 'Media',
    suggested: true,
    icon: 'spotify',
    keywords: 'spotify music audio playlist embed song',
    build: () => ({
      title: 'Spotify Playlist',
      url: 'https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
      embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
      embedProvider: 'Spotify',
      displayMode: 'classic',
      contentType: 'media',
      actionType: 'embed',
      icon: 'spotify',
    }),
  },
  {
    key: 'youtube-embed',
    name: 'YouTube Video / Playlist',
    description: 'Featured 16:9 or in-page YouTube player',
    category: 'Media',
    suggested: true,
    icon: 'youtube',
    keywords: 'youtube video playlist embed stream',
    build: () => ({
      title: 'YouTube Video',
      url: 'https://www.youtube.com/@ths04mdat',
      embedProvider: 'YouTube',
      displayMode: 'featured',
      contentType: 'media',
      actionType: 'embed',
      icon: 'youtube',
      platformBadge: 'youtube',
    }),
  },
  {
    key: 'pdf-document',
    name: 'PDF / Document / File',
    description: 'Preview PDF or attach any downloadable document',
    category: 'Media',
    suggested: true,
    icon: 'file',
    keywords: 'pdf document file resume cv attachment download',
    build: () => ({
      title: 'PDF Document',
      url: './assets/files/document.pdf',
      displayMode: 'classic',
      contentType: 'file',
      actionType: 'file',
      icon: 'file',
      fileMeta: {
        fileName: 'document.pdf',
        extension: 'pdf',
        previewKind: 'pdf',
      },
    }),
  },
  {
    key: 'product-card',
    name: 'Product Card',
    description: 'Showcase item price, tag, description, and checkout CTA',
    category: 'Commerce',
    suggested: true,
    icon: 'commerce',
    keywords: 'shop product store merch price sale buy',
    build: () => ({
      title: 'Featured Product',
      subtitle: 'Limited drop',
      url: 'https://example.com/shop',
      displayMode: 'featured',
      contentType: 'commerce',
      actionType: 'link',
      icon: 'commerce',
      commerceMeta: {
        price: '199.000',
        currency: '₫',
        tag: 'New',
        ctaLabel: 'Buy now',
        description: 'Available now.',
      },
    }),
  },
  {
    key: 'tip-jar',
    name: 'Tip Jar / Support',
    description: 'Accept tips or support via Ko-fi, Buy Me a Coffee, or PayPal',
    category: 'Commerce',
    icon: 'commerce',
    keywords: 'tip jar support donate coffee kofi paypal vietqr',
    build: () => ({
      title: 'Support & Tip Jar',
      subtitle: 'Buy me a cup of matcha',
      url: 'https://ko-fi.com/',
      displayMode: 'classic',
      contentType: 'commerce',
      actionType: 'link',
      icon: 'commerce',
      commerceMeta: {
        tag: 'Support',
        ctaLabel: 'Support',
      },
    }),
  },
  {
    key: 'digital-download',
    name: 'Digital Product / Gumroad',
    description: 'Sell or share presets, templates, or e-books',
    category: 'Commerce',
    icon: 'commerce',
    keywords: 'digital download gumroad preset template ebook',
    build: () => ({
      title: 'Digital Download',
      url: 'https://gumroad.com/',
      displayMode: 'classic',
      contentType: 'commerce',
      actionType: 'link',
      icon: 'commerce',
      commerceMeta: {
        price: '9',
        currency: '$',
        tag: 'Digital',
        ctaLabel: 'Get access',
      },
    }),
  },
  {
    key: 'payment-qr',
    name: 'Payment QR / VietQR Card',
    description: 'Expandable QR payment image alongside direct payment link',
    category: 'Commerce',
    icon: 'commerce',
    keywords: 'qr vietqr payment bank transfer',
    build: () => ({
      title: 'Payment QR',
      subtitle: 'Scan or open payment link',
      displayMode: 'classic',
      contentType: 'commerce',
      actionType: 'link',
      icon: 'commerce',
      commerceMeta: {
        tag: 'QR',
        ctaLabel: 'Pay now',
      },
    }),
  },
  {
    key: 'social-instagram',
    name: 'Instagram',
    description: 'Link to Instagram profile or reel',
    category: 'Social',
    icon: 'instagram',
    keywords: 'instagram ig social photos',
    build: () => ({
      title: 'Instagram',
      url: 'https://instagram.com/',
      displayMode: 'classic',
      contentType: 'social',
      actionType: 'link',
      icon: 'instagram',
      platformBadge: 'instagram',
    }),
  },
  {
    key: 'social-tiktok',
    name: 'TikTok',
    description: 'Link to TikTok profile or clip',
    category: 'Social',
    icon: 'tiktok',
    keywords: 'tiktok short video social',
    build: () => ({
      title: 'TikTok',
      url: 'https://tiktok.com/',
      displayMode: 'classic',
      contentType: 'social',
      actionType: 'link',
      icon: 'tiktok',
      platformBadge: 'tiktok',
    }),
  },
  {
    key: 'social-profile-spotlight',
    name: 'Social Profile Spotlight',
    description: '3-tile banner header, avatar, stats, and Follow CTA',
    category: 'Social',
    icon: 'instagram',
    keywords: 'profile card spotlight follow bio social',
    build: () => ({
      title: 'Creator Profile',
      url: 'https://instagram.com/',
      displayMode: 'profile',
      contentType: 'social',
      actionType: 'link',
      icon: 'instagram',
      platformBadge: 'instagram',
      profileMeta: {
        handle: '@handle',
        bio: 'Creative notes & daily updates',
        ctaLabel: 'Follow',
      },
    }),
  },
  {
    key: 'social-github',
    name: 'GitHub',
    description: 'Share repositories, open-source work, or profile',
    category: 'Social',
    icon: 'github',
    keywords: 'github code developer repo',
    build: () => ({
      title: 'GitHub',
      url: 'https://github.com/',
      displayMode: 'classic',
      contentType: 'link',
      actionType: 'link',
      icon: 'github',
    }),
  },
  {
    key: 'social-discord',
    name: 'Discord / Community',
    description: 'Invite visitors to Discord, Telegram, Threads, or Zalo',
    category: 'Social',
    icon: 'discord',
    keywords: 'discord community chat server telegram threads zalo',
    build: () => ({
      title: 'Discord Community',
      url: 'https://discord.com/',
      displayMode: 'classic',
      contentType: 'social',
      actionType: 'link',
      icon: 'discord',
      platformBadge: 'discord',
    }),
  },
  {
    key: 'soundcloud-embed',
    name: 'SoundCloud Track / Set',
    description: 'In-page SoundCloud player embed',
    category: 'Media',
    icon: 'soundcloud',
    keywords: 'soundcloud audio track music embed',
    build: () => ({
      title: 'SoundCloud Track',
      url: 'https://soundcloud.com/',
      embedProvider: 'SoundCloud',
      displayMode: 'classic',
      contentType: 'media',
      actionType: 'embed',
      icon: 'soundcloud',
    }),
  },
  {
    key: 'apple-music-embed',
    name: 'Apple Music',
    description: 'In-page Apple Music song or album embed',
    category: 'Media',
    icon: 'apple-music',
    keywords: 'apple music embed song album',
    build: () => ({
      title: 'Apple Music',
      url: 'https://music.apple.com/',
      embedProvider: 'Apple Music',
      displayMode: 'classic',
      contentType: 'media',
      actionType: 'embed',
      icon: 'apple-music',
    }),
  },
  {
    key: 'vimeo-embed',
    name: 'Vimeo Video',
    description: 'Embed a Vimeo film or showcase',
    category: 'Media',
    icon: 'video',
    keywords: 'vimeo video film embed',
    build: () => ({
      title: 'Vimeo Showcase',
      url: 'https://vimeo.com/',
      embedProvider: 'Vimeo',
      displayMode: 'featured',
      contentType: 'media',
      actionType: 'embed',
      icon: 'video',
    }),
  },
  {
    key: 'figma-embed',
    name: 'Figma / Maps / CodePen Embed',
    description: 'Smart embed for Figma, Google Maps, or CodePen URLs',
    category: 'Media',
    icon: 'figma',
    keywords: 'figma google maps codepen embed prototype',
    build: () => ({
      title: 'Interactive Embed',
      url: 'https://www.figma.com/',
      embedProvider: 'Figma',
      displayMode: 'classic',
      contentType: 'media',
      actionType: 'embed',
      icon: 'figma',
    }),
  },
  {
    key: 'web-iframe-embed',
    name: 'Generic Web Iframe Embed',
    description: 'Open any embeddable webpage inside an in-page modal viewer',
    category: 'Media',
    icon: 'globe',
    keywords: 'web iframe embed webpage page',
    build: () => ({
      title: 'Web Page Embed',
      url: 'https://example.com',
      embedUrl: 'https://example.com',
      embedProvider: 'Web',
      displayMode: 'classic',
      contentType: 'media',
      actionType: 'embed',
      icon: 'globe',
    }),
  },
  {
    key: 'media-cards-fan',
    name: 'Fanned Cards Collection',
    description: 'Overlapping fanned media stack with unlimited items',
    category: 'Media',
    icon: 'image',
    keywords: 'cards fanned collage playlist media',
    build: () => ({
      title: 'Media Stack',
      subtitle: 'Curated collection',
      url: 'https://example.com',
      displayMode: 'cards',
      contentType: 'media',
      actionType: 'link',
      icon: 'image',
    }),
  },
  {
    key: 'media-bento-grid',
    name: 'Bento Grid Gallery',
    description: 'Multi-tile bento photo & link showcase',
    category: 'Media',
    icon: 'image',
    keywords: 'grid bento gallery photos tiles',
    build: () => ({
      title: 'Photo Grid',
      displayMode: 'grid',
      contentType: 'media',
      actionType: 'link',
      icon: 'image',
    }),
  },
  {
    key: 'media-carousel',
    name: 'Swipeable Carousel',
    description: 'Horizontal gallery with prev/next controls & pagination dots',
    category: 'Media',
    icon: 'image',
    keywords: 'carousel slider gallery swipe slides',
    build: () => ({
      title: 'Gallery Carousel',
      displayMode: 'carousel',
      contentType: 'media',
      actionType: 'link',
      icon: 'image',
    }),
  },
  {
    key: 'media-single-spotlight',
    name: 'Single Post Spotlight',
    description: 'Centered 1:1 post showcase with pagination stepping',
    category: 'Media',
    icon: 'image',
    keywords: 'single post spotlight square',
    build: () => ({
      title: 'Post Spotlight',
      displayMode: 'single',
      contentType: 'media',
      actionType: 'link',
      icon: 'image',
    }),
  },
  {
    key: 'audio-file',
    name: 'Audio File (.mp3 / .wav)',
    description: 'Built-in HTML5 audio player modal for direct audio files',
    category: 'Media',
    icon: 'audio',
    keywords: 'audio mp3 wav ogg m4a music podcast file',
    build: () => ({
      title: 'Audio Track',
      url: './assets/files/track.mp3',
      displayMode: 'classic',
      contentType: 'file',
      actionType: 'file',
      icon: 'audio',
      fileMeta: {
        fileName: 'track.mp3',
        extension: 'mp3',
        previewKind: 'audio',
      },
    }),
  },
  {
    key: 'video-file',
    name: 'Video File (.mp4 / .webm)',
    description: 'Built-in HTML5 video player modal for direct video files',
    category: 'Media',
    icon: 'video',
    keywords: 'video mp4 webm clip file',
    build: () => ({
      title: 'Video Clip',
      url: './assets/files/clip.mp4',
      displayMode: 'featured',
      contentType: 'file',
      actionType: 'file',
      icon: 'video',
      fileMeta: {
        fileName: 'clip.mp4',
        extension: 'mp4',
        previewKind: 'video',
      },
    }),
  },
  {
    key: 'download-file',
    name: 'Downloadable File (ZIP, DOCX, etc.)',
    description: 'Attach any downloadable archive, document, or binary file',
    category: 'Media',
    icon: 'file',
    keywords: 'zip docx xlsx pptx apk download file attachment',
    build: () => ({
      title: 'Downloadable Resource',
      url: './assets/files/bundle.zip',
      displayMode: 'classic',
      contentType: 'file',
      actionType: 'file',
      icon: 'file',
      fileMeta: {
        fileName: 'bundle.zip',
        extension: 'zip',
        previewKind: 'download',
      },
    }),
  },
  {
    key: 'contact-vcard',
    name: 'Save Contact (.vcf vCard)',
    description: 'Generate downloadable vCard 3.0 file with 1-click copy',
    category: 'Contact',
    suggested: true,
    icon: 'phone',
    keywords: 'vcard vcf contact card save phone email',
    build: () => ({
      title: 'Save My Contact',
      subtitle: 'Tap to save vCard or copy details',
      displayMode: 'classic',
      contentType: 'contact',
      actionType: 'vcard',
      icon: 'phone',
      contactMeta: {
        name: 'Minh Đạt',
        email: '',
        phone: '',
        copyLabel: 'Copy email',
      },
    }),
  },
  {
    key: 'contact-email',
    name: 'Email Contact (mailto:)',
    description: 'Direct email button with copyable address',
    category: 'Contact',
    icon: 'email',
    keywords: 'email mailto contact address',
    build: () => ({
      title: 'Email Me',
      subtitle: 'hello@example.com',
      url: 'mailto:hello@example.com',
      displayMode: 'classic',
      contentType: 'contact',
      actionType: 'link',
      icon: 'email',
      contactMeta: {
        email: 'hello@example.com',
        copyValue: 'hello@example.com',
        copyLabel: 'Copy email',
      },
    }),
  },
  {
    key: 'contact-copy',
    name: '1-Click Copy Contact',
    description: 'Copy Discord handle, bank number, or Zalo ID in one tap',
    category: 'Contact',
    icon: 'link',
    keywords: 'copy discord handle bank zalo phone',
    build: () => ({
      title: 'Discord Handle',
      subtitle: 'Tap to copy handle',
      displayMode: 'classic',
      contentType: 'contact',
      actionType: 'copy',
      icon: 'discord',
      contactMeta: {
        copyValue: '@mdat.ths04',
        copyLabel: 'Copy handle',
      },
    }),
  },
  {
    key: 'event-ics',
    name: 'Upcoming Event + Calendar (.ics)',
    description: 'Countdown badge, location, RSVP link, and .ics calendar export',
    category: 'Events',
    suggested: true,
    icon: 'calendar',
    keywords: 'event calendar ics schedule countdown rsvp',
    build: () => ({
      title: 'Upcoming Event',
      subtitle: 'Save the date',
      displayMode: 'classic',
      contentType: 'event',
      actionType: 'ics',
      icon: 'calendar',
      eventMeta: {
        startIso: defaultFutureIso(),
        location: 'Online',
        ctaLabel: 'RSVP',
        description: '',
      },
    }),
  },
  {
    key: 'event-stream',
    name: 'Livestream / Release Countdown',
    description: 'Featured event card with live countdown and external link',
    category: 'Events',
    icon: 'calendar',
    keywords: 'livestream release premiere countdown event',
    build: () => ({
      title: 'Release Premiere',
      url: 'https://youtube.com/',
      displayMode: 'featured',
      contentType: 'event',
      actionType: 'link',
      icon: 'calendar',
      eventMeta: {
        startIso: defaultFutureIso(),
        location: 'YouTube Live',
        ctaLabel: 'Watch live',
      },
    }),
  },
  {
    key: 'text-callout',
    name: 'Rich Text Announcement / Callout',
    description: 'Multi-line note card with Buttercream or Aurora tint',
    category: 'Text',
    suggested: true,
    icon: 'text',
    keywords: 'text note announcement bio callout markdown',
    build: () => ({
      title: 'Note',
      textBody: 'Write an announcement, schedule update, or personal note here.',
      textAlign: 'left',
      textTint: 'butter',
      displayMode: 'classic',
      contentType: 'text',
      actionType: 'none',
      icon: 'text',
    }),
  },
  {
    key: 'text-divider',
    name: 'Frost Hairline Divider',
    description: 'Subtle Alolan Ninetales crest or labeled section separator',
    category: 'Text',
    icon: 'crest',
    keywords: 'divider separator hairline frost crest',
    build: () => ({
      title: 'Divider',
      displayMode: 'classic',
      contentType: 'divider',
      actionType: 'none',
      icon: 'crest',
    }),
  },
];

/**
 * Linktree-parity Add Content catalog modal with 8 categories (`Suggested` through `View all`),
 * instant search filtering, and zero paywall or block-type restrictions.
 */
export function AddContentCatalogModal({
  isOpen,
  sectionTitle,
  onSelectTemplate,
  onClose,
}: AddContentCatalogModalProps) {
  const [activeCategory, setActiveCategory] = useState<CatalogCategory>('Suggested');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTemplates = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query) {
      return CATALOG_TEMPLATES.filter((tpl) =>
        `${tpl.name} ${tpl.description} ${tpl.category} ${tpl.keywords}`
          .toLowerCase()
          .includes(query),
      );
    }

    if (activeCategory === 'View all') {
      return CATALOG_TEMPLATES;
    }

    if (activeCategory === 'Suggested') {
      return CATALOG_TEMPLATES.filter((tpl) => tpl.suggested);
    }

    return CATALOG_TEMPLATES.filter((tpl) => tpl.category === activeCategory);
  }, [activeCategory, searchQuery]);

  const handleChoose = (template: CatalogTemplate) => {
    const newItem: LinkItem = {
      id: nextTemplateItemId(),
      enabled: true,
      ...template.build(),
    };
    setSearchQuery('');
    onSelectTemplate(newItem);
    onClose();
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title={sectionTitle ? `Add content · ${sectionTitle}` : 'Add content'}
      maxWidthClass="max-w-[740px]"
    >
      <div className="p-4 sm:p-5 space-y-4">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[var(--ink-secondary)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search content templates"
            placeholder="Search links, Spotify, YouTube, PDF, vCard, events, text..."
            className="w-full rounded-full border border-[rgba(216,198,152,0.9)] bg-white pl-10 pr-4 py-2 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/65 focus:outline-none focus:border-[#5B7E96]"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <nav
            aria-label="Content categories"
            className="flex sm:flex-col gap-1.5 overflow-x-auto sm:overflow-visible pb-1 sm:pb-0 sm:w-40 shrink-0"
          >
            {CATALOG_CATEGORIES.map((category) => {
              const isSelected = activeCategory === category && !searchQuery.trim();
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => {
                    setActiveCategory(category);
                    setSearchQuery('');
                  }}
                  aria-pressed={isSelected}
                  className={`px-3 py-2 rounded-xl text-left text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#211B14] text-[#FFFDF4] font-semibold'
                      : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[rgba(246,229,175,0.45)]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 min-w-0">
            {filteredTemplates.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/70 p-6 text-center text-[13px] text-[var(--ink-secondary)]">
                No templates match "{searchQuery}". Try searching "Website", "PDF", or "Text".
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredTemplates.map((template) => (
                  <button
                    key={template.key}
                    type="button"
                    onClick={() => handleChoose(template)}
                    className="flex items-start gap-3 rounded-2xl border border-[rgba(216,198,152,0.85)] bg-[#FFFDF7]/90 hover:bg-[#FFF8E0] hover:border-[#5B7E96] p-3 text-left transition-colors cursor-pointer"
                  >
                    <span className="w-9 h-9 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#F6E5AF]/80 to-[#D6EEFC]/80 border border-[rgba(216,198,152,0.75)] text-[var(--ink-primary)] shrink-0">
                      <PlatformIcon name={template.icon} className="w-4 h-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-[var(--ink-primary)]">
                        {template.name}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-[var(--ink-secondary)]">
                        {template.description}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
}
