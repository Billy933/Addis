import { z } from 'zod';

export const cmsUrl = z
  .string()
  .max(2048)
  .refine((value) => {
    if (!value) return true;
    if (
      /[\s\\]/.test(value) ||
      [...value].some((character) => character.charCodeAt(0) < 32)
    )
      return false;
    return (
      /^\/(?!\/)/.test(value) ||
      /^#[\w-]+$/.test(value) ||
      /^https:\/\/[^/]+/i.test(value) ||
      /^mailto:[^@]+@[^@]+$/.test(value) ||
      /^tel:\+?[\d -]+$/.test(value)
    );
  }, 'Use a site path, HTTPS URL, email link or telephone link');
export const cmsImageUrl = cmsUrl.refine(
  (value) => !value || value.startsWith('/') || value.startsWith('https://'),
  'Use a site path or HTTPS image URL',
);
export const cmsSeoSchema = z.object({
  title: z.string().max(200).default(''),
  description: z.string().max(500).default(''),
  keywords: z.string().max(500).default(''),
  image: cmsImageUrl.default(''),
  canonical: z
    .union([z.literal(''), z.url().refine((v) => v.startsWith('https://'))])
    .default(''),
  noindex: z.boolean().default(false),
  tags: z
    .array(
      z.object({
        name: z
          .string()
          .regex(/^[a-zA-Z][a-zA-Z0-9:_-]{0,79}$/)
          .refine(
            (name) =>
              ![
                'description',
                'robots',
                'keywords',
                'site-url',
                'seo-indexing',
                'og:title',
                'og:description',
                'og:image',
                'og:type',
                'og:url',
                'twitter:title',
                'twitter:description',
                'twitter:image',
                'twitter:card',
              ].includes(name.toLowerCase()),
            'Use the dedicated SEO fields for this tag',
          ),
        content: z.string().max(2048),
      }),
    )
    .max(30)
    .optional(),
});
export const websiteContentSchema = z.object({
  values: z
    .record(z.string().max(180), z.string().max(10000))
    .refine((v) => Object.keys(v).length <= 2500)
    .default({}),
  headings: z
    .record(z.string().max(180), z.enum(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']))
    .default({}),
  seo: z
    .record(
      z
        .string()
        .regex(/^\/(?!internal|api)[a-zA-Z0-9/?=&_-]*$/)
        .max(200),
      cmsSeoSchema,
    )
    .default({}),
});
export const cmsBlockSchema = z
  .object({
    id: z.string().min(1).max(80),
    type: z.enum(['paragraph', 'heading', 'image', 'list', 'quote', 'button']),
    text: z.string().max(20000).default(''),
    url: cmsUrl.default(''),
    alt: z.string().max(500).default(''),
    level: z.enum(['h2', 'h3', 'h4', 'h5', 'h6']).default('h2'),
  })
  .superRefine((v, ctx) => {
    if (
      v.type === 'image' &&
      (!v.url || !cmsImageUrl.safeParse(v.url).success || !v.alt.trim())
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Images require a safe URL and alternative text',
      });
    if (v.type === 'button' && (!v.url || !v.text.trim()))
      ctx.addIssue({
        code: 'custom',
        message: 'Buttons require a label and destination',
      });
    if (v.type !== 'image' && !v.text.trim())
      ctx.addIssue({ code: 'custom', message: 'Enter block content' });
  });
export const blogContentSchema = z
  .object({
    slug: z
      .string()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(160),
    locale: z.enum(['en', 'am']).default('en'),
    title: z.string().trim().min(3).max(200),
    summary: z.string().max(500).default(''),
    author: z.string().max(120).default('Addissystems'),
    category: z.string().max(100).default('News'),
    cover: cmsImageUrl.default(''),
    coverAlt: z.string().max(500).default(''),
    blocks: z.array(cmsBlockSchema).min(1).max(150),
    seo: cmsSeoSchema,
  })
  .superRefine((v, ctx) => {
    if (v.cover && !v.coverAlt.trim())
      ctx.addIssue({
        code: 'custom',
        path: ['coverAlt'],
        message: 'Add alternative text for the cover image',
      });
    if (new Set(v.blocks.map((b) => b.id)).size !== v.blocks.length)
      ctx.addIssue({
        code: 'custom',
        path: ['blocks'],
        message: 'Block IDs must be unique',
      });
  });
export const cmsSaveSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('website'),
    content: websiteContentSchema,
    version: z.number().int().nonnegative(),
    action: z.enum(['save', 'publish', 'unpublish']),
  }),
  z.object({
    kind: z.literal('blog'),
    content: blogContentSchema,
    version: z.number().int().nonnegative(),
    action: z.enum(['save', 'publish', 'unpublish']),
  }),
]);
export type WebsiteContent = z.infer<typeof websiteContentSchema>;
export type CmsSeo = z.infer<typeof cmsSeoSchema>;
export type BlogContent = z.infer<typeof blogContentSchema>;
export type CmsBlock = z.infer<typeof cmsBlockSchema>;
export type CmsDocument<T = WebsiteContent | BlogContent> = {
  id: string;
  kind: 'website' | 'blog';
  draft: T;
  published: T | null;
  version: number;
  published_at: string | null;
  updated_at: string;
};
