export type ActivityStatus = 'pending' | 'completed';

export interface ActivityAttachment {
  id: string | null;
  uri: string;
  name: string;
}

export interface ServiceActivity {
  activity_id: string | number;
  user_id: number;
  log_id: number | null;
  name: string;
  requested_by: string;
  description: string;
  status: ActivityStatus;
  scheduled_for: string | null; // YYYY-MM-DD HH:mm
  completed_at: string | null; // YYYY-MM-DD HH:mm:ss
  attachment_id: string | null;
  attachment_uri: string | null;
  attachment_name: string | null;
  attachments: ActivityAttachment[];
  latitude: number | null;
  longitude: number | null;
  activity_time: string; // YYYY-MM-DD HH:mm:ss
  created_at: string;
  synced: boolean;
}

export interface ActivityAttachmentDraft {
  uri: string;
  fileName: string;
  mimeType: string;
}

export interface CreateActivityInput {
  user_id: number;
  log_id: number | null;
  name: string;
  requested_by: string;
  description: string;
  status: ActivityStatus;
  scheduled_for: string | null;
  completed_at: string | null;
  attachments: ActivityAttachmentDraft[];
  latitude: number | null;
  longitude: number | null;
  activity_time: string;
}

export interface UpdateActivityStatusInput {
  user_id: number;
  activity_id: string | number;
  status: ActivityStatus;
  completed_at: string | null;
  newAttachments: ActivityAttachmentDraft[];
}
