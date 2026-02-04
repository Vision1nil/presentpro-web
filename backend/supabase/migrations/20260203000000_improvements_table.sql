-- Improvements table: stores analyses, topic chats, plan chats, and history
CREATE TABLE public.improvements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('deca', 'interview')),
  type text NOT NULL CHECK (type IN ('analysis', 'topic_chat', 'plan_chat', 'history')),

  -- For analysis & history types
  top_issues jsonb,
  sessions_used uuid[],

  -- For chat types (topic_chat, plan_chat)
  topic_id text,
  messages jsonb,
  message_summary jsonb,
  context jsonb,

  -- Common
  created_at timestamptz DEFAULT now() NOT NULL,
  expires_at timestamptz,

  -- Constraints
  CONSTRAINT valid_analysis CHECK (
    type NOT IN ('analysis', 'history') OR (top_issues IS NOT NULL AND sessions_used IS NOT NULL)
  ),
  CONSTRAINT valid_topic_chat CHECK (
    type != 'topic_chat' OR topic_id IS NOT NULL
  )
);

-- Indexes for common queries
CREATE INDEX idx_improvements_user_mode_type ON public.improvements(user_id, mode, type);
CREATE INDEX idx_improvements_user_type_expires ON public.improvements(user_id, type, expires_at);
CREATE INDEX idx_improvements_expires ON public.improvements(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX idx_improvements_topic ON public.improvements(user_id, mode, topic_id) WHERE type = 'topic_chat';

-- Enable RLS
ALTER TABLE public.improvements ENABLE ROW LEVEL SECURITY;

-- RLS Policies (users can only access their own data)
CREATE POLICY "improvements_select_own" ON public.improvements
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "improvements_insert_own" ON public.improvements
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "improvements_update_own" ON public.improvements
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "improvements_delete_own" ON public.improvements
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Comment for documentation
COMMENT ON TABLE public.improvements IS 'Stores improvement analyses, topic chats, plan chats, and analysis history. Types: analysis (24h cache), topic_chat (7 day expiry), plan_chat (7 day expiry), history (permanent).';
