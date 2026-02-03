-- Add video storage preference to profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS save_practice_videos boolean DEFAULT true;

-- Comment for documentation
COMMENT ON COLUMN public.profiles.save_practice_videos IS 'User preference to save practice session videos to storage (1-week retention)';
