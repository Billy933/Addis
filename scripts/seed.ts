import { Pool } from 'pg';

const pool = new Pool({
  connectionString:
    process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL,
});
// Seed as drafts: product owners must review and explicitly publish real support content.
const guides = [
  [
    'getting-started',
    'Getting started with Hex',
    'getting-started',
    'Prepare your account and workspace before creating documents.',
    'Confirm you are using the intended Hex environment. Ask your administrator to verify your account and assigned roles.\n\nReview the seller information required for your invoice workflow. Familiarize yourself with invoices, receipts, and registration status before processing a transaction.\n\nIf you cannot access a feature, include its name and a sanitized error in a support ticket. Never include credentials.',
  ],
  [
    'invoice-status',
    'Understanding invoice registration status',
    'invoices',
    'Check the outcome before retrying a submission.',
    'Review the invoice registration status and available response message. Verify required customer and seller information.\n\nIf an outcome is pending or unclear, ask your administrator to review the activity history before resubmitting. Registration and payment are separate states.\n\nFor support, provide the time of the attempt, displayed status, and sanitized error.',
  ],
  [
    'withholding',
    'Getting help with withholding receipts',
    'payments',
    'Prepare useful details for a receipt inquiry.',
    'Identify the related invoice and whether the receipt belongs to a customer or supplier workflow. Review the amounts and receipt processing status with your finance team.\n\nDescribe the expected result and observed result. If the submission outcome is uncertain, request a review before creating another receipt.',
  ],
  [
    'account-access',
    'Troubleshooting sign-in and access',
    'account',
    'Work through account and permission questions.',
    'Check that you are opening the correct Hex environment and using the correct account.\n\nIf sign-in succeeds but a feature is unavailable, ask your administrator to review your permissions. Record the time, browser, affected page, and sanitized error. Never share your password or cookies.',
  ],
  [
    'api-support',
    'Before you contact API support',
    'integrations',
    'Collect diagnostics without sharing secrets.',
    'Record the environment, endpoint path, HTTP method, and request time. Capture the response status and a sanitized error message.\n\nRemove API keys, authorization headers, signatures, certificates, personal information, and financial details from examples. Describe whether previous attempts may have succeeded.',
  ],
  [
    'safe-diagnostics',
    'Sharing diagnostic information safely',
    'troubleshooting',
    'Help support investigate while protecting your data.',
    'Share the action, time, and displayed error needed to explain the issue. Redact personal and financial details from screenshots.\n\nNever share passwords, API tokens, private keys, certificates, or session cookies. Use the approved support upload process if an authorized agent requests a file.',
  ],
];
try {
  for (const [slug, title, category, summary, body] of guides) {
    await pool.query(
      "INSERT INTO support.articles(slug,title,category,summary,body,author_id) VALUES($1,$2,$3,$4,$5,'00000000-0000-0000-0000-000000000000') ON CONFLICT(slug,locale) DO NOTHING",
      [slug, title, category, summary, body],
    );
  }
  console.log(
    'Six draft guides created. Review and publish them in the staff console.',
  );
} finally {
  await pool.end();
}
