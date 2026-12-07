# Hex client knowledge

`hex-guides.json` contains 54 English and 12 Amharic articles derived from the Hex MOR dashboard source at the recorded commit. The source-file hashes and per-article evidence paths are internal provenance; the importer excludes them from public article content and model excerpts.

The guides cover invoice and POS creation, buyer classification, inventory, seller configuration, software tax calculations, payments, supplier withholding, notes, cancellation, exports, public links, access, activity logs and API integration. They describe the inspected implementation, not a legal/tax certification, production availability guarantee or a record of executed fiscal tests.

From `hex-support`:

```bash
pnpm knowledge:import             # Validate content, no database writes
pnpm knowledge:import --publish   # Insert new published articles
```

The backend environment selects the support database. The importer only uses existing support tables, inserts new article revisions and audit events, and runs the batch in one transaction. It creates no fiscal documents and sends no email or SMS.

All imported slugs start with `hex-`. Existing articles, including draft edits and earlier imported guides, are preserved with `ON CONFLICT DO NOTHING`. Rerunning the command cannot overwrite staff edits. The all-zero author UUID denotes the system import convention used by the starter seed; audit records identify the import batch and source revision without impersonating a staff user.

New guides are published so the chatbot can retrieve them immediately. Staff can review, amend or archive them through Knowledge base. English and Amharic variants share a slug but remain separate articles selected by guide language. Recheck source-backed content when the deployed Hex version changes. Update existing imported content through the editorial workflow rather than assuming a rerun will replace it.

The catalog identifies 14 entries as FAQs using `isFaq: true`: 10 English and 4 Amharic. They remain ordinary knowledge articles, with the same source evidence and answers. Fresh imports persist the FAQ classification; existing records and staff edits remain protected by the importer's conflict handling. In the staff editor, **Display this article as an FAQ** controls classification. Publishing exposes the question/answer in the FAQ accordion and makes it available to Ask Hex; draft changes stay private until published.

Live checks confirmed relevant retrieval for 16 English/Amharic questions and grounded English answers. The configured model produced an inaccurate Amharic paraphrase, so Amharic responses require a verbatim passage from a cited guide; otherwise the chatbot offers guide cards. Article availability and valid citations alone do not establish generated-answer quality.
