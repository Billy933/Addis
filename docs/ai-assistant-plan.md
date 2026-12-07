# Ask Hex: Groq setup

Ask Hex answers questions using retrieved, published knowledge articles. Groq runs on the backend; the browser never receives the provider key. Missing configuration and provider failures return guide cards and the contact-support fallback.

## Enable locally

1. Create a Groq API key at <https://console.groq.com/keys>.
2. Add these values to the existing private `apps/back-end/support/.env`:

   ```ini
   GROQ_API_KEY=your-key-here
   GROQ_MODEL=openai/gpt-oss-20b
   ```

3. Restart the backend from your existing development terminal so it loads the new variables. The frontend does not need a key.
4. Review and publish articles in the staff console. Seed articles start as drafts and remain unavailable to the public chatbot until published.
5. Open Ask Hex in the help center. Test a question covered by a published article, an unsupported question, and both guide languages where published translations exist.

For deployment, configure the same variables in the backend's environment or the existing `hex-support-env` Kubernetes secret, then restart the backend through the deployment flow. Keep credentials out of Git and all `VITE_*` variables.

## Limits and behavior

Defaults are documented in the backend `.env.example`:

- `GROQ_TIMEOUT_MS=20000`: provider timeout.
- `GROQ_MAX_COMPLETION_TOKENS=1536`: output token ceiling, including model reasoning.
- `ASSISTANT_REQUESTS_PER_MINUTE=6`: public endpoint requests per IP. Only enable `TRUST_PROXY` behind a proxy that replaces forwarded IP headers.
- `ASSISTANT_DAILY_REQUEST_LIMIT=200`: provider attempts per UTC day, shared through the existing database across API replicas. Attempts include failures and retries. Zero disables provider calls. This limits requests, not a precise currency spend; configure spend controls in Groq too.

No new database migration or SDK dependency is required. Existing support tables must already be provisioned.

`POST /api/public/assistant/answers` accepts a 3-200 character question, `en`/`am` locale and up to four previous questions, each at most 200 characters. The browser sends questions only as conversation context; it cannot provide trusted article content or system instructions.

Retrieval ranks up to three matching public article snapshots and extracts bounded relevant passages. Archived articles and unpublished drafts are excluded. A draft edit preserves the last published snapshot, matching the existing knowledge-base behavior. No tickets, private customer records, internal notes, attachments or staff conversations enter retrieval.

Groq receives the current question, bounded previous questions and the retrieved public excerpts. Its structured response must cite IDs from those excerpts. The backend validates the result and builds article links from database fields. Answers render as plain text. Citation validation proves the references exist; it does not prove that every statement is supported.

The response returns an answer with sources, related guides with a fallback reason, or no public matches. Provider credentials, raw provider errors and article bodies are not returned. Request logs record the request ID, outcome, fallback reason and total token usage when available, without logging questions, answers or keys.

## Validation and next steps

The focused `tests/assistant.test.ts` exercises request bounds, retrieval constraints, provider payloads, valid/forged citations, missing configuration, quota exhaustion, provider errors, malformed/truncated output, timeout and cancellation using mocks. It does not establish live model accuracy or real database query execution.

After configuring a key, evaluate English and Amharic questions, follow-ups, prompt-injection attempts, unsupported topics and factual support for every answer. Confirm cancellation, mobile layout and keyboard focus in the browser. Review model behavior before public rollout. Add semantic retrieval only if measured keyword-search coverage is insufficient.

Groq references: [API](https://console.groq.com/docs/api-reference), [structured outputs](https://console.groq.com/docs/structured-outputs), [rate limits](https://console.groq.com/docs/rate-limits).

Amharic generation uses an additional source-quote check: the answer must be a verbatim passage from a cited public excerpt after whitespace normalization. Unsupported paraphrases return guide cards. This guard was added after a live test produced incorrect Amharic instructions despite a valid article citation.
