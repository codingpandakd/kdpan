import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// Writing lives as markdown files in src/content/writing/.
// One file = one article. The fields below are the small header
// (frontmatter) every article starts with.
const writing = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/writing' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    kicker: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { writing };
