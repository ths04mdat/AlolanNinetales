import { memo } from 'react';
import type { ContentType } from '../../../shared/schema';
import { CarouselCard } from './CarouselCard';
import { CardsFanCard } from './CardsFanCard';
import { ClassicCard } from './ClassicCard';
import { FeaturedCard } from './FeaturedCard';
import { GridBentoCard } from './GridBentoCard';
import { ProfileHighlightCard } from './ProfileHighlightCard';
import { SingleSpotlightCard } from './SingleSpotlightCard';
import { UniversalBlockCard } from './UniversalBlockCard';
import type { BaseCardProps } from './cardShared';

const UNIVERSAL_BLOCK_TYPES: ReadonlySet<ContentType> = new Set([
  'divider',
  'text',
  'commerce',
  'contact',
  'event',
  'file',
]);

function ContentItemRendererInner(props: BaseCardProps) {
  const { item } = props;

  if (UNIVERSAL_BLOCK_TYPES.has(item.contentType)) {
    return <UniversalBlockCard {...props} />;
  }

  switch (item.displayMode) {
    case 'featured':
      return <FeaturedCard {...props} />;
    case 'cards':
      return <CardsFanCard {...props} />;
    case 'grid':
      return <GridBentoCard {...props} />;
    case 'carousel':
      return <CarouselCard {...props} />;
    case 'profile':
      return <ProfileHighlightCard {...props} />;
    case 'single':
      return <SingleSpotlightCard {...props} />;
    case 'classic':
    default:
      return <ClassicCard {...props} />;
  }
}

export const ContentItemRenderer = memo(ContentItemRendererInner);
