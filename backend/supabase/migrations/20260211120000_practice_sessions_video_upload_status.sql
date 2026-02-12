-- Add video upload status tracking columns to practice_sessions
-- Supports the direct-upload control plane (upload-intent / complete endpoints)

ALTER TABLE public.practice_sessions
  ADD COLUMN IF NOT EXISTS video_upload_status text NOT NULL DEFAULT 'none'
    CHECK (video_upload_status IN ('none', 'pending', 'complete', 'failed')),
  ADD COLUMN IF NOT EXISTS video_uploaded_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS video_upload_error varchar(1000) NULL;

-- Partial index for monitoring/cleanup of non-idle upload states
CREATE INDEX IF NOT EXISTS idx_practice_sessions_video_upload_status
  ON public.practice_sessions (video_upload_status)
  WHERE video_upload_status <> 'none';
