import type { priorities, statuses } from '@hex-support/contracts';

export type Ticket = {
  id: string;
  reference: string;
  subject: string;
  category: string;
  priority: (typeof priorities)[number];
  status: (typeof statuses)[number];
  requester_name: string;
  company_name: string;
  submitted_via: 'account' | 'public';
  tenant_id: string;
  assignee_id: string | null;
  updated_at: string;
  version: number;
  first_response_due: string;
  resolution_due: string;
  first_response_at: string | null;
};

export type Message = {
  id: string;
  author_id: string;
  author_name: string;
  body: string;
  internal: boolean;
  created_at: string;
};

export type Attachment = {
  id: string;
  filename: string;
  message_id: string;
  size: number;
};

export type TicketDetail = Ticket & {
  messages: Message[];
  attachments: Attachment[];
  events: {
    id: number;
    kind: string;
    actor_name: string;
    created_at: string;
    data: { status?: string };
  }[];
  affected_reference: string;
  requester_email: string | null;
  contact_phone: string;
  company_tin: string;
  company_address: string;
};
