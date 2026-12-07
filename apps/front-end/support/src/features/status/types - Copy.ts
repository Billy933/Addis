export type ComponentStatus = {
  id: string;
  name: string;
  description: string;
  status: string;
  observed_at: string | null;
  samples: number;
  operational_percentage: string | null;
};

export type Incident = {
  id: string;
  title: string;
  severity: string;
  state: string;
  starts_at: string | null;
  ends_at: string | null;
  updated_at: string;
  updates: { id: number; state: string; body: string; created_at: string }[];
  component_ids: string[];
};
