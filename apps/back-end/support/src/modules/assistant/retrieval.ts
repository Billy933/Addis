import type { AssistantRequest, AssistantSource } from '@hex-support/contracts';
import type { Queryable } from '../../db/client';

export type PublishedGuide = AssistantSource & { body: string };

const stopWords = new Set(
  'a an and are as at be can could do does for from had has have help how i in is me my of on or our please should tell the their there these they this to us was we what when where which who why will with would you your'.split(
    ' ',
  ),
);

export function guideSearchTerms(input: AssistantRequest) {
  const followUp =
    /\b(it|that|those|them|this|these|same|instead)\b|ይህ|እነዚህ/iu.test(
      input.question,
    );
  const text = [input.question, followUp ? input.history.at(-1) : '']
    .filter(Boolean)
    .join(' ');
  return [
    ...new Set(
      text
        .normalize('NFKC')
        .toLowerCase()
        .match(/[\p{L}\p{N}]{2,}/gu),
    ),
  ]
    .filter((term) => !stopWords.has(term))
    .slice(0, 12)
    .join(' OR ');
}

export async function findPublishedGuides(
  db: Queryable,
  input: AssistantRequest,
): Promise<PublishedGuide[]> {
  // FAQs are published knowledge articles, so the same search includes them.
  // Always retrieve the published snapshot, never the editable draft fields.
  const terms = guideSearchTerms(input);
  if (!terms) {
    return [];
  }
  const result = await db.query<PublishedGuide>(
    `WITH documents AS (
      SELECT id, slug, locale,
        published_content->>'title' AS title,
        published_content->>'summary' AS summary,
        coalesce(published_content->>'body', '') AS body,
        setweight(to_tsvector($2::regconfig, coalesce(published_content->>'title', '')), 'A') ||
        setweight(to_tsvector($2::regconfig, coalesce(published_content->>'summary', '')), 'B') ||
        setweight(to_tsvector($2::regconfig, coalesce(published_content->>'body', '')), 'C') AS document
      FROM support.articles
      WHERE published_content IS NOT NULL AND state <> 'archived' AND locale = $1
    ), search AS (SELECT websearch_to_tsquery($2::regconfig, $3) AS query)
    SELECT id, slug, locale, title, summary,
      left(ts_headline($2::regconfig, body, query,
        'MaxFragments=3, MaxWords=180, MinWords=30, StartSel=[, StopSel=]'), 6000) AS body
    FROM documents CROSS JOIN search
    WHERE document @@ query
    ORDER BY ts_rank_cd(document, query) DESC, id
    LIMIT 3`,
    [input.locale, input.locale === 'en' ? 'english' : 'simple', terms],
  );
  return result.rows;
}
