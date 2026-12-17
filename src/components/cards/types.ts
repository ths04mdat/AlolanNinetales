import type { ReactNode } from 'react';
import type { LinkItem } from '../../types/config';

/** Shared props contract implemented by all 7 unlocked display mode card components. */
export interface DisplayCardProps {
  item: LinkItem;
  onActivate: (item: LinkItem, subUrl?: string) => void;
  onShare: (item: LinkItem) => void;
  badgeText?: string;
  footerMeta?: ReactNode;
}
