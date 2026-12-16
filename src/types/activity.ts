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
  attachments: ActivityAttachmentDraft[];
  latitude: number | null;
  longitude: number | null;
  activity_time: string;
}
