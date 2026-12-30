import { Suspense, lazy, memo } from 'react';
import type { ContentType } from '../../../shared/schema';
import { ClassicCard } from './ClassicCard';
import { FeaturedCard } from './FeaturedCard';
import type { BaseCardProps } from './cardShared';

const CardsFanCard = lazy(() =>
  import('./CardsFanCard').then((m) => ({ default: m.CardsFanCard })),
);

const GridBentoCard = lazy(() =>
  import('./GridBentoCard').then((m) => ({ default: m.GridBentoCard })),
);
const CarouselCard = lazy(() =>
  import('./CarouselCard').then((m) => ({ default: m.CarouselCard })),
);
const ProfileHighlightCard = lazy(() =>
  import('./ProfileHighlightCard').then((m) => ({ default: m.ProfileHighlightCard })),
);
const SingleSpotlightCard = lazy(() =>
  import('./SingleSpotlightCard').then((m) => ({ default: m.SingleSpotlightCard })),
);
const UniversalBlockCard = lazy(() =>
  import('./UniversalBlockCard').then((m) => ({ default: m.UniversalBlockCard })),
);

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
    return (
      <Suspense fallback={null}>
        <UniversalBlockCard {...props} />
      </Suspense>
    );
  }

  switch (item.displayMode) {
    case 'featured':
      return <FeaturedCard {...props} />;
    case 'cards':
      return (
        <Suspense fallback={null}>
          <CardsFanCard {...props} />
        </Suspense>
      );
    case 'grid':
      return (
        <Suspense fallback={null}>
          <GridBentoCard {...props} />
        </Suspense>
      );
    case 'carousel':
      return (
        <Suspense fallback={null}>
          <CarouselCard {...props} />
        </Suspense>
      );
    case 'profile':
      return (
        <Suspense fallback={null}>
          <ProfileHighlightCard {...props} />
        </Suspense>
      );
    case 'single':
      return (
        <Suspense fallback={null}>
          <SingleSpotlightCard {...props} />
        </Suspense>
      );
    case 'classic':
    default:
      return <ClassicCard {...props} />;
  }
}

export const ContentItemRenderer = memo(ContentItemRendererInner);
