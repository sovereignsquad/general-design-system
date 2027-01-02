import { AspectRatio } from '@mantine/core';
import { GdsGeneratedThumbnail } from './GdsGeneratedThumbnail';

/** The seeded picture a media slot draws without media of its own. Decorative: the surface names it. */
export function GeneratedMediaFallback({ seed, label, ratio }: { seed: string; label: string; /** Width / height; without it the picture fills its parent. */ ratio?: number }) {
  const picture = (
    <GdsGeneratedThumbnail
      seed={seed}
      categories={[{ key: 'media', label, icon: 'Gallery' }]}
      aspectRatio={ratio === 1 ? '1:1' : ratio !== undefined && ratio > 1.5 ? '16:9' : '4:3'}
      badges="none"
      style={{ width: '100%', height: '100%' }}
    />
  );
  return ratio === undefined ? picture : <AspectRatio ratio={ratio} w="100%">{picture}</AspectRatio>;
}
