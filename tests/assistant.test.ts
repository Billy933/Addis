import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assistantRequestSchema,
  assistantResponseSchema,
} from '@hex-support/contracts';
import type { Queryable } from '../apps/back-end/support/src/db/client';
import { answerFromGuides } from '../apps/back-end/support/src/modules/assistant/assistant.service';
import {
  findPublishedGuides,
  guideSearchTerms,
  type PublishedGuide,
} from '../apps/back-end/support/src/modules/assistant/retrieval';

const input = assistantRequestSchema.parse({
  question: 'How do I create an invoice?',
});
const guide: PublishedGuide = {
  id: '11111111-1111-4111-8111-111111111111',
  slug: 'create-invoice',
  locale: 'en',
  title: 'Create an invoice',
  summary: 'Create and register an invoice.',
  body: 'Open Invoices and select New invoice.',
};
const settings = {
  apiKey: 'test-key',
  model: 'openai/gpt-oss-20b',
  timeoutMs: 1000,
  maxTokens: 1536,
  reserveRequest: async () => true,
};

function completion(answer: unknown, finishReason = 'stop') {
  return Response.json({
    choices: [
      {
        finish_reason: finishReason,
        message: { content: JSON.stringify(answer) },
      },
    ],
    usage: { total_tokens: 160 },
  });
}

test('Assistant input bounds conversation context and rejects private fields', () => {
  for (const change of [
    { question: ' ' },
    { question: 'x'.repeat(201) },
    { locale: 'unknown' },
    { history: Array(5).fill('Previous question') },
    { history: ['x'.repeat(201)] },
    { context: 'private ticket content' },
  ]) {
    assert.equal(
      assistantRequestSchema.safeParse({ ...input, ...change }).success,
      false,
    );
  }
});

test('Natural questions search meaningful terms and follow-ups include previous topics', () => {
  assert.equal(guideSearchTerms(input), 'create OR invoice');
  assert.match(
    guideSearchTerms({
      ...input,
      question: 'Can I cancel it?',
      history: [input.question],
    }),
    /cancel.*invoice/,
  );
  assert.equal(
    guideSearchTerms({ ...input, question: 'ደረሰኝ መፍጠር', locale: 'am' }),
    'ደረሰኝ OR መፍጠር',
  );
});

test('Retrieval uses only public snapshots, parameterized locale/search and bounded excerpts', async () => {
  let sql = '';
  let values: unknown[] = [];
  const db = {
    query: async (text: string, params: unknown[]) => {
      sql = text;
      values = params;
      return { rows: [guide] };
    },
  } as unknown as Queryable;
  assert.deepEqual(await findPublishedGuides(db, input), [guide]);
  assert.match(
    sql,
    /published_content IS NOT NULL AND state <> 'archived' AND locale = \$1/,
  );
  assert.match(sql, /published_content->>'body'/);
  assert.match(sql, /ts_headline/);
  assert.match(sql, /6000/);
  assert.match(sql, /LIMIT 3/);
  assert.deepEqual(values, ['en', 'english', 'create OR invoice']);
});

test('No key, no published matches and exhausted budget never call Groq', async () => {
  let calls = 0;
  let reservations = 0;
  const options = {
    ...settings,
    fetcher: async () => {
      calls++;
      throw new Error('Unexpected provider call');
    },
    reserveRequest: async () => {
      reservations++;
      return false;
    },
  };
  const absent = await answerFromGuides(input, [guide], {
    ...options,
    apiKey: '',
  });
  assert.equal(absent.result.status, 'guides');
  assert.ok(
    absent.result.status === 'guides' &&
      absent.result.reason === 'not_configured',
  );
  const empty = await answerFromGuides(input, [], options);
  assert.equal(empty.result.status, 'empty');
  assert.equal(reservations, 0);
  const limited = await answerFromGuides(input, [guide], options);
  assert.ok(
    limited.result.status === 'guides' && limited.result.reason === 'limited',
  );
  assert.equal(reservations, 1);
  assert.equal(calls, 0);
  assert.equal(JSON.stringify(absent).includes(guide.body), false);
  assistantResponseSchema.parse(absent.result);
});

test('Groq receives bounded guide context; only validated citations return to the UI', async () => {
  const second = {
    ...guide,
    id: '22222222-2222-4222-8222-222222222222',
    slug: 'other',
  };
  const fetcher: typeof fetch = async (url, options) => {
    assert.equal(url, 'https://api.groq.com/openai/v1/chat/completions');
    assert.equal(
      new Headers(options?.headers).get('authorization'),
      'Bearer test-key',
    );
    const payload = JSON.parse(String(options?.body));
    assert.equal(payload.model, settings.model);
    assert.equal(payload.max_completion_tokens, settings.maxTokens);
    assert.equal(payload.response_format.json_schema.strict, true);
    const context = JSON.parse(payload.messages[1].content);
    assert.equal(context.question, input.question);
    assert.equal(context.excerpts[0].body, guide.body);
    assert.equal(payload.tools, undefined);
    return completion({
      supported: true,
      answer: 'Open Invoices and select New invoice.',
      sourceIds: [guide.id],
    });
  };
  const response = await answerFromGuides(input, [guide, second], {
    ...settings,
    fetcher,
  });
  assert.equal(response.result.status, 'answered');
  assert.equal(response.tokens, 160);
  assert.equal(response.result.sources.length, 1);
  assert.equal(response.result.sources[0].id, guide.id);
  assert.equal('body' in response.result.sources[0], false);
  assistantResponseSchema.parse(response.result);
});

test('Unsupported, forged, malformed and truncated answers keep the guide fallback', async () => {
  const responses = [
    completion({ supported: false, answer: '', sourceIds: [] }),
    completion({
      supported: true,
      answer: 'Invented answer',
      sourceIds: ['forged-id'],
    }),
    completion({ supported: true, answer: 'Uncited answer', sourceIds: [] }),
    completion({
      supported: true,
      answer: 'Answer',
      sourceIds: [guide.id],
      url: 'https://invented.test',
    }),
    completion(
      { supported: true, answer: 'Partial answer', sourceIds: [guide.id] },
      'length',
    ),
    new Response('invalid json'),
  ];
  for (const response of responses) {
    const result = await answerFromGuides(input, [guide], {
      ...settings,
      fetcher: async () => response,
    });
    assert.equal(result.result.status, 'guides');
    assert.equal(result.result.answer, null);
    assert.equal(result.result.sources[0].id, guide.id);
  }
});

test('Provider errors, timeouts and cancellation do not expose credentials or raw errors', async () => {
  for (const status of [401, 403, 429, 500]) {
    const result = await answerFromGuides(input, [guide], {
      ...settings,
      fetcher: async () =>
        new Response('private provider error test-key', { status }),
    });
    assert.ok(result.result.status === 'guides');
    assert.equal(
      result.result.reason,
      status === 429 ? 'limited' : 'unavailable',
    );
    assert.doesNotMatch(JSON.stringify(result), /test-key|private provider/);
  }
  const timeout = await answerFromGuides(input, [guide], {
    ...settings,
    timeoutMs: 1,
    fetcher: async (_url, options) => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      options?.signal?.throwIfAborted();
      throw new Error('Expected timeout');
    },
  });
  assert.ok(
    timeout.result.status === 'guides' &&
      timeout.result.reason === 'unavailable',
  );
  const controller = new AbortController();
  await assert.rejects(
    answerFromGuides(input, [guide], {
      ...settings,
      signal: controller.signal,
      fetcher: async () => {
        controller.abort();
        throw controller.signal.reason;
      },
    }),
    { name: 'AbortError' },
  );
});

test('Amharic answers must quote a cited published excerpt instead of inventing instructions', async () => {
  const amharic = {
    ...guide,
    locale: 'am' as const,
    body: 'Invoices ይክፈቱ። Create invoice ይምረጡ። እቃዎችን ያክሉ።',
  };
  const question = { ...input, locale: 'am' as const };
  for (const [answer, expected] of [
    ['Invoices ይክፈቱ። Create invoice ይምረጡ።', 'answered'],
    ['የተፈጠረ ያልተደገፈ መመሪያ ይከተሉ።', 'guides'],
  ]) {
    const result = await answerFromGuides(question, [amharic], {
      ...settings,
      fetcher: async () =>
        completion({ supported: true, answer, sourceIds: [guide.id] }),
    });
    assert.equal(result.result.status, expected);
    if (result.result.status === 'guides') {
      assert.equal(result.result.reason, 'no_answer');
      assert.equal(result.result.answer, null);
    }
  }
});
