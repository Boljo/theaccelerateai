import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const nonEmpty = z.string().trim().min(1);

function isValidIsoDate(ymd: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const date = new Date(`${ymd}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === ymd;
}

const isoDate = z
  .union([z.string(), z.date()])
  .transform((val) => (val instanceof Date ? val.toISOString().slice(0, 10) : val.trim()))
  .refine(isValidIsoDate, 'Expected a valid YYYY-MM-DD date');

export const collections = {
  journal: defineCollection({
    loader: glob({ pattern: '*.md', base: './content/journal' }),
    schema: z.object({
      title: nonEmpty,
      subtitle: nonEmpty,
      author: nonEmpty,
      date: isoDate,
    }),
  }),
};
