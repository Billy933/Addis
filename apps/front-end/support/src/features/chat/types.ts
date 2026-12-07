export type Conversation = {
  id: string;
  requester_name: string;
  tenant_id: string;
  state: string;
  assignee_id: string | null;
  ticket_id: string | null;
  created_at: string;
  messages: {
    id: number;
    author_name: string;
    author_id: string;
    body: string;
    created_at: string;
  }[];
};
