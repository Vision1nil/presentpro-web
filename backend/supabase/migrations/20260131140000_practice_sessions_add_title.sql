-- Add title column for AI-generated session labels
ALTER TABLE practice_sessions
ADD COLUMN title TEXT;

-- Add comment for documentation
COMMENT ON COLUMN practice_sessions.title IS 'AI-generated 20-word-max summary of the session topic';
