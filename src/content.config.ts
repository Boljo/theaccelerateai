import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const journal = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/journal' }),
  schema: z.object({
    title: z.string(),
    subtitle: z.string(),
    author: z.string().default('Boljo'),
    date: z.string(),
  }),
});

export const collections = {
  journal,
};
