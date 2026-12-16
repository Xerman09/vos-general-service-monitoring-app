export type SosCategory =
  | 'Medical'
  | 'Safety'
  | 'Vehicle Breakdown'
  | 'Facility Hazard'
  | 'Other';

export interface SosAlert {
  sos_id: string | number;
  user_id: number;
  user_name: string;
  category: SosCategory;
  note: string;
  latitude: number | null;
  longitude: number | null;
  triggered_at: string; // YYYY-MM-DD HH:mm:ss
  status: 'active' | 'resolved';
  synced: boolean;
}

export interface CreateSosInput {
  user_id: number;
  user_name: string;
  category: SosCategory;
  note: string;
  latitude: number | null;
  longitude: number | null;
  triggered_at: string;
}
