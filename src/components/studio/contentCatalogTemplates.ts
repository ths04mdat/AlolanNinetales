import type { ComponentType } from 'react';
import {
  AddressBook,
  CalendarBlank,
  FileArrowUp,
  LinkSimple,
  Minus,
  PlayCircle,
  ShareNetwork,
  ShoppingBag,
  TextT,
} from '@phosphor-icons/react';
import type { LinkItem } from '../../../shared/schema';

export const CATALOG_CATEGORIES = [
  'Social',
  'Link',
  'Media Embed',
  'Document / Vault',
  'Commerce',
  'Contact vCard',
  'Event',
  'Text & Divider',
] as const;

export type CatalogCategory = (typeof CATALOG_CATEGORIES)[number];

export interface CatalogTemplate {
  id: string;
  category: CatalogCategory;
  name: string;
  description: string;
  keywords: string;
  Icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  buildItem: (id: string) => LinkItem;
}

export function createCatalogItemId(): string {
  return `item-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function baseItem(
  id: string,
  overrides: Partial<LinkItem> & Pick<LinkItem, 'title' | 'contentType' | 'actionType'>,
): LinkItem {
  return {
    id,
    enabled: true,
    audience: 'both',
    displayMode: 'classic',
    highlight: 'none',
    statusEffectIds: [],
    visualMode: 'auto',
    ...overrides,
  };
}

export const CATALOG_TEMPLATES: readonly CatalogTemplate[] = [
  {
    id: 'tpl-social-instagram',
    category: 'Social',
    name: 'Instagram Profile',
    description: 'Connected social handle with avatar sync support.',
    keywords: 'social photo handle profile connected',
    Icon: ShareNetwork,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Instagram',
        subtitle: '@yourhandle',
        url: 'https://www.instagram.com/',
        contentType: 'social',
        actionType: 'link',
        audience: 'personal',
        visualMode: 'motif',
        motifId: 'wolf-companion',
        connectedAccount: { platform: 'instagram', handle: 'yourhandle', confirmed: false, autoSyncAvatar: false },
      }),
  },
  {
    id: 'tpl-social-github',
    category: 'Social',
    name: 'GitHub Profile',
    description: 'Developer profile card for Overworld and /work.',
    keywords: 'social code developer open source git',
    Icon: ShareNetwork,
    buildItem: (id) =>
      baseItem(id, {
        title: 'GitHub',
        subtitle: 'github.com/username',
        url: 'https://github.com/',
        contentType: 'social',
        actionType: 'link',
        audience: 'both',
        visualMode: 'motif',
        motifId: 'crafting-bench',
        connectedAccount: { platform: 'github', handle: 'username', confirmed: false, autoSyncAvatar: false },
      }),
  },
  {
    id: 'tpl-link-standard',
    category: 'Link',
    name: 'Website Link',
    description: 'Classic chalk-voxel link card with optional badge.',
    keywords: 'url external site bookmark web',
    Icon: LinkSimple,
    buildItem: (id) =>
      baseItem(id, {
        title: 'New Website Link',
        subtitle: 'Short description of destination',
        url: 'https://example.com',
        contentType: 'link',
        actionType: 'link',
        visualMode: 'motif',
        motifId: 'compass',
      }),
  },
  {
    id: 'tpl-link-featured',
    category: 'Link',
    name: 'Featured Project Card',
    description: 'Prominent featured card with enchant border highlight.',
    keywords: 'project spotlight hero showcase portfolio',
    Icon: LinkSimple,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Featured Project',
        subtitle: 'Highlight your flagship work or release',
        url: 'https://example.com/project',
        badge: 'Live',
        displayMode: 'featured',
        highlight: 'enchant-border',
        contentType: 'link',
        actionType: 'link',
        visualMode: 'motif',
        motifId: 'diamond-ore',
      }),
  },
  {
    id: 'tpl-media-spotify',
    category: 'Media Embed',
    name: 'Spotify Playlist Embed',
    description: 'Playable inline Spotify playlist card.',
    keywords: 'spotify music audio playlist embed player',
    Icon: PlayCircle,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Spotify Playlist',
        subtitle: 'Play inline',
        url: 'https://open.spotify.com/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
        embedUrl: 'https://open.spotify.com/embed/playlist/4gSAd0Lt6ik2UMDIPPhxOR',
        embedProvider: 'spotify',
        platformBadge: 'spotify',
        audience: 'personal',
        contentType: 'media',
        actionType: 'embed',
        visualMode: 'motif',
        motifId: 'jukebox-disc',
      }),
  },
  {
    id: 'tpl-media-youtube',
    category: 'Media Embed',
    name: 'YouTube Video Embed',
    description: 'Inline YouTube video using youtube-nocookie.',
    keywords: 'youtube video embed watch stream',
    Icon: PlayCircle,
    buildItem: (id) =>
      baseItem(id, {
        title: 'YouTube Video',
        subtitle: 'Watch inline',
        url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        embedUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
        embedProvider: 'youtube',
        platformBadge: 'youtube',
        displayMode: 'featured',
        contentType: 'media',
        actionType: 'embed',
        visualMode: 'motif',
        motifId: 'jukebox-disc',
      }),
  },
  {
    id: 'tpl-media-gallery',
    category: 'Media Embed',
    name: 'Media Carousel Gallery',
    description: 'Swipeable horizontal gallery with captions.',
    keywords: 'gallery photos carousel images slides',
    Icon: PlayCircle,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Visual Gallery',
        subtitle: 'Add up to 12 images',
        displayMode: 'carousel',
        contentType: 'media',
        actionType: 'none',
        visualMode: 'motif',
        motifId: 'diamond-ore',
        mediaItems: [],
      }),
  },
  {
    id: 'tpl-file-download',
    category: 'Document / Vault',
    name: 'Downloadable File',
    description: 'Direct R2 file download with filename and size badge.',
    keywords: 'file download pdf zip archive document',
    Icon: FileArrowUp,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Downloadable File',
        subtitle: 'Direct file download',
        ctaLabel: 'Download',
        contentType: 'file',
        actionType: 'download',
        visualMode: 'motif',
        motifId: 'treasure-chest',
        fileMeta: { mode: 'download', fileName: 'resource.pdf', sizeLabel: '1.2 MB' },
      }),
  },
  {
    id: 'tpl-file-vault',
    category: 'Document / Vault',
    name: 'Redacted Vault PDF',
    description: 'View-only watermarked WebP vault document.',
    keywords: 'vault certificate resume cv redacted pdf watermark',
    Icon: FileArrowUp,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Vault Document',
        subtitle: 'View-only redacted & watermarked preview',
        badge: 'Vault',
        contentType: 'file',
        actionType: 'vault',
        visualMode: 'motif',
        motifId: 'enchanted-book',
        fileMeta: { mode: 'vault', fileName: 'Protected Document', watermarkText: 'Viewed on ths04.id.vn' },
      }),
  },
  {
    id: 'tpl-commerce-product',
    category: 'Commerce',
    name: 'Digital Product',
    description: 'Card with price, sale strikethrough, and checkout link.',
    keywords: 'shop store buy price merch product checkout',
    Icon: ShoppingBag,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Digital Resource Pack',
        subtitle: 'Price badge and checkout action',
        url: 'https://example.com/checkout',
        badge: 'New',
        displayMode: 'cards',
        contentType: 'commerce',
        actionType: 'link',
        visualMode: 'motif',
        motifId: 'emerald-gem',
        commerceMeta: { price: '19', currency: 'USD', ctaLabel: 'Get it', checkoutUrl: 'https://example.com/checkout' },
      }),
  },
  {
    id: 'tpl-contact-vcard',
    category: 'Contact vCard',
    name: 'Contact vCard (.vcf)',
    description: 'Downloadable contact card with email, role, and website.',
    keywords: 'contact email phone vcard vcf address',
    Icon: AddressBook,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Save Contact',
        subtitle: 'Email, role, and downloadable .vcf card',
        url: 'mailto:contact@ths04.id.vn',
        ctaLabel: 'Save Contact',
        contentType: 'contact',
        actionType: 'vcard',
        visualMode: 'motif',
        motifId: 'torch-lantern',
        contactMeta: { fullName: 'Your Name', email: 'contact@ths04.id.vn' },
      }),
  },
  {
    id: 'tpl-event-meetup',
    category: 'Event',
    name: 'Upcoming Event',
    description: 'Countdown badge, venue link, RSVP, and .ics export.',
    keywords: 'event calendar meetup talk rsvp countdown ics',
    Icon: CalendarBlank,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Upcoming Event',
        subtitle: 'Live countdown and calendar invite',
        ctaLabel: 'Add to Calendar',
        contentType: 'event',
        actionType: 'event',
        visualMode: 'motif',
        motifId: 'redstone-spark',
        eventMeta: { startsAt: '2027-01-15T18:00:00.000Z', venue: 'Online Stream', ctaLabel: 'RSVP' },
      }),
  },
  {
    id: 'tpl-text-note',
    category: 'Text & Divider',
    name: 'Text Note Block',
    description: 'Readable callout note with title and multiline body.',
    keywords: 'text note announcement paragraph bio callout',
    Icon: TextT,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Quick Note',
        body: 'Share a short update, status note, or context for visitors.',
        contentType: 'text',
        actionType: 'none',
        visualMode: 'icon',
      }),
  },
  {
    id: 'tpl-divider-rule',
    category: 'Text & Divider',
    name: 'Section Divider',
    description: 'Subtle horizontal chalk divider between link groups.',
    keywords: 'divider separator rule break spacer',
    Icon: Minus,
    buildItem: (id) =>
      baseItem(id, {
        title: 'Divider',
        contentType: 'divider',
        actionType: 'none',
        visualMode: 'icon',
      }),
  },
];
