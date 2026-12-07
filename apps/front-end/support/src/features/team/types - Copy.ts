export type Member = {
  user_id: string;
  tenant_id: string;
  full_name: string;
  role: string;
  active: boolean;
  available_until: string | null;
};
