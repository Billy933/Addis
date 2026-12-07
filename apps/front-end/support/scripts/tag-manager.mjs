export function renderTagManager(html, enabled, nonce = '') {
  if (!enabled) {
    return html.replace(
      /<!--google-tag-manager-(head|body)-start-->[\s\S]*?<!--google-tag-manager-\1-end-->/g,
      '',
    );
  }
  return html.replaceAll('__GTM_NONCE__', nonce);
}
