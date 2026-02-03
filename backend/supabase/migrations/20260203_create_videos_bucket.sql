-- Create storage bucket for practice videos
-- Note: The bucket must be created via Supabase Dashboard or CLI
-- This file documents the intended configuration and creates RLS policies

-- Bucket configuration (create manually in Dashboard):
-- Name: practice-videos
-- Public: false (requires signed URLs)
-- File size limit: 500MB
-- Allowed MIME types: video/webm, video/mp4

-- RLS Policies for the bucket:

-- Allow authenticated users to upload their own videos
-- Path pattern: {user_id}/{session_id}.webm
CREATE POLICY "Users can upload own videos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'practice-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to read their own videos
CREATE POLICY "Users can read own videos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'practice-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to delete their own videos
CREATE POLICY "Users can delete own videos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'practice-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);
