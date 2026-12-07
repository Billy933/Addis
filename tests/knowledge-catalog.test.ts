import assert from 'node:assert/strict';
import test from 'node:test';
import {
  loadKnowledgeCatalog,
  parseKnowledgeCatalog,
} from '../scripts/knowledge-catalog';

test('Hex knowledge contains sourced English and Amharic guides across the client workflows', async () => {
  const catalog = await loadKnowledgeCatalog();
  assert.equal(catalog.articles.length, 66);
  assert.equal(
    catalog.articles.filter((guide) => guide.locale === 'en').length,
    54,
  );
  assert.equal(
    catalog.articles.filter((guide) => guide.locale === 'am').length,
    12,
  );
  assert.equal(
    new Set(catalog.articles.map((guide) => guide.category)).size,
    6,
  );
  for (const guide of catalog.articles) {
    assert.ok(guide.body.split('\n\n').length >= 3, guide.slug);
    for (const source of guide.sources) {
      assert.match(catalog.sourceFiles[source], /^[a-f0-9]{64}$/);
    }
    if (guide.locale === 'am') {
      assert.match(guide.body, /[\u1200-\u137f]/);
      assert.ok(
        catalog.articles.some(
          (english) => english.slug === guide.slug && english.locale === 'en',
        ),
      );
    }
  }
});

test('Catalog rejects public secrets, duplicate identities and missing evidence', async () => {
  const catalog = await loadKnowledgeCatalog();
  const article = catalog.articles[0];
  assert.throws(
    () => parseKnowledgeCatalog({ ...catalog, articles: [article, article] }),
    /Duplicate/,
  );
  assert.throws(
    () => parseKnowledgeCatalog({ ...catalog, sourceFiles: {} }),
    /Missing source/,
  );
  for (const body of [
    'postgresql://user:password@database.example/client',
    `gsk_${'x'.repeat(30)}`,
    `Bearer ${'x'.repeat(30)}`,
    '-----BEGIN PRIVATE KEY-----',
  ]) {
    assert.throws(
      () =>
        parseKnowledgeCatalog({ ...catalog, articles: [{ ...article, body }] }),
      /Possible secret/,
    );
  }
});
