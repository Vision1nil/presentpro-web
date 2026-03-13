export interface UserProfile {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  save_practice_videos: boolean;
  posthog_analytics_enabled: boolean;
  demo_status?: 'eligible' | 'in_progress' | 'completed' | 'expired';
  demo_session_id?: string | null;
  demo_started_at?: string | null;
  demo_completed_at?: string | null;
  demo_expires_at?: string | null;
  requires_profile_completion?: boolean;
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
