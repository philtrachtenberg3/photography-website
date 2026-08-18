import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const photos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/photos' }),
  schema: ({ image }) =>
    z.object({
      // Shown as the caption / detail-page heading. Doesn't have to be the
      // photo's "official" name — "Flatiron at dusk" is fine.
      title: z.string(),

      // When the photo was taken (not uploaded). Accepts "2025-03-14".
      date: z.coerce.date(),

      // Kept separate so the homepage filter bar can group by city.
      city: z.string(),
      country: z.string(),

      // Drives the category filter. A photo can have more than one, e.g.
      // a park framed by skyline. Add new categories here AND to the
      // filter bar buttons in src/components/FilterBar.astro.
      tags: z.array(z.enum(['architecture', 'nature', 'art', 'street'])).min(1),

      // Local image file, processed by Astro's image pipeline (resized,
      // served as webp/avif automatically).
      image: image(),
      alt: z.string(),
    }),
});

export const collections = { photos };
