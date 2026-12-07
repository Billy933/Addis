import assert from 'node:assert/strict';
import test from 'node:test';
import {
  blogContentSchema,
  cmsSaveSchema,
  cmsUrl,
  websiteContentSchema,
} from '../packages/contracts/index';
const post = {
  slug: 'first-post',
  title: 'A first post',
  summary: 'Summary',
  blocks: [{ id: 'p1', type: 'paragraph', text: 'Hello from Addissystems.' }],
  seo: {},
};
test('CMS rejects executable URLs, malformed slugs, image accessibility omissions and invalid headings', () => {
  for (const unsafe of [
    'javascript:alert(1)',
    '//evil.test/payload',
    'data:text/html,hi',
    '/\\evil.test',
    'https://site.test/\nscript',
  ])
    assert.equal(cmsUrl.safeParse(unsafe).success, false, unsafe);
  for (const safe of [
    '/contact',
    '/api/public/cms/media/123',
    'https://images.example.test/banner.jpg',
    'tel:+251970555354',
    'mailto:sales@example.test',
    '#plans',
  ])
    assert.equal(cmsUrl.safeParse(safe).success, true, safe);
  assert.equal(blogContentSchema.safeParse(post).success, true);
  assert.equal(
    blogContentSchema.safeParse({ ...post, slug: '../admin' }).success,
    false,
  );
  assert.equal(
    blogContentSchema.safeParse({ ...post, cover: '/banner.jpg' }).success,
    false,
  );
  assert.equal(
    blogContentSchema.safeParse({
      ...post,
      blocks: [{ id: 'x', type: 'image', url: '/banner.jpg', alt: '' }],
    }).success,
    false,
  );
  assert.equal(
    blogContentSchema.safeParse({
      ...post,
      blocks: [{ id: 'x', type: 'heading', text: 'Hi', level: 'h1' }],
    }).success,
    false,
  );
  assert.equal(
    blogContentSchema.safeParse({
      ...post,
      blocks: [...post.blocks, ...post.blocks],
    }).success,
    false,
  );
  assert.equal(
    websiteContentSchema.safeParse({ headings: { hero: 'script' } }).success,
    false,
  );
  assert.equal(
    websiteContentSchema.safeParse({
      seo: { '/internal/account': { title: 'Private' } },
    }).success,
    false,
  );
});
test('CMS writes require a version, a known action and valid structured content', () => {
  assert.equal(
    cmsSaveSchema.safeParse({
      kind: 'blog',
      content: post,
      version: 0,
      action: 'save',
    }).success,
    true,
  );
  for (const change of [
    { version: undefined },
    { version: -1 },
    { action: 'delete' },
    { kind: 'anything' },
  ])
    assert.equal(
      cmsSaveSchema.safeParse({
        kind: 'blog',
        content: post,
        version: 0,
        action: 'publish',
        ...change,
      }).success,
      false,
    );
});
