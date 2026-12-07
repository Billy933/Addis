import { readFile } from 'node:fs/promises';
import {
  articleFieldsSchema,
  validateArticleContent,
} from '@hex-support/contracts';
import { z } from 'zod';

const sourcePath = z
  .string()
  .regex(
    /^(apps\/(front-end|back-end)\/(dashboard|manage|mor)\/src\/|packages\/(common|back-end|mor-data)\/src\/)[a-zA-Z0-9_./$-]+$/,
  )
  .refine((value) => !value.split('/').includes('..'), 'Invalid source path');

const catalogSchema = z
  .object({
    sourceProject: z.literal('Hex MOR dashboard'),
    sourceCommit: z.string().regex(/^[a-f0-9]{40}$/),
    reviewedOn: z.iso.date(),
    sourceFiles: z.record(sourcePath, z.string().regex(/^[a-f0-9]{64}$/)),
    articles: z
      .array(
        articleFieldsSchema
          .omit({ state: true, version: true })
          .extend({
            sources: z.array(sourcePath).min(1),
          })
          .strict()
          .superRefine(validateArticleContent),
      )
      .min(1)
      .max(200),
  })
  .strict();

export function parseKnowledgeCatalog(value: unknown) {
  const catalog = catalogSchema.parse(value);
  const identities = new Set<string>();
  const categories = new Set([
    'getting-started',
    'invoices',
    'payments',
    'account',
    'integrations',
    'troubleshooting',
  ]);
  const secret =
    /postgres(?:ql)?:\/\/|\b(?:gsk_|npg_|re_)[a-zA-Z0-9]{12,}|-----BEGIN (?:RSA )?PRIVATE KEY|Bearer\s+[a-zA-Z0-9_.-]{24,}/;
  for (const article of catalog.articles) {
    const identity = `${article.slug}:${article.locale}`;
    if (!article.slug.startsWith('hex-') || identities.has(identity)) {
      throw new Error(`Duplicate or unnamespaced guide: ${identity}`);
    }
    identities.add(identity);
    if (!categories.has(article.category)) {
      throw new Error(`Unknown guide category: ${article.category}`);
    }
    if (article.sources.some((path) => !(path in catalog.sourceFiles))) {
      throw new Error(`Missing source evidence for ${identity}`);
    }
    if (secret.test(`${article.title}\n${article.summary}\n${article.body}`)) {
      throw new Error(`Possible secret in public guide: ${identity}`);
    }
  }
  return catalog;
}

export async function loadKnowledgeCatalog() {
  return parseKnowledgeCatalog(
    JSON.parse(
      await readFile(
        new URL('../docs/knowledge/hex-guides.json', import.meta.url),
        'utf8',
      ),
    ),
  );
}
