export function notificationMessage(
  kind: string,
  payload: Record<string, string>,
  appUrl: string,
) {
  const reference = payload.reference;
  const text =
    kind === 'verification'
      ? payload.text
      : kind === 'sla_breach'
        ? `Ticket ${reference} has an overdue ${payload.kind} target. Review the staff queue at ${appUrl}/internal/tickets.`
        : kind === 'ticket_created'
          ? `Your support request ${reference} has been received. Keep this reference for follow-up. Our support team will contact you using the details you supplied.`
          : kind === 'ticket_reply'
            ? `${payload.author || 'Hex Support'} replied to support request ${reference}:\n\n${payload.body || 'An update is available. Please contact the support team and include your request reference.'}\n\nYour request reference: ${reference}`
            : `Support request ${reference} is now ${(payload.status || 'updated').replaceAll('_', ' ')}. Keep this reference for follow-up.`;
  return {
    subject:
      kind === 'verification' ? payload.subject : `Hex Support: ${reference}`,
    text,
  };
}
