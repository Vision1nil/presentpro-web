export interface UserProfile {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  save_practice_videos: boolean;
  posthog_analytics_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface CoachNote {
  id: string;
  session_id: string;
  notes: string;
  created_at: string;
  session_subject?: string | null;
  session_title?: string | null;  // AI-generated session label
  session_duration?: number | null;
}
