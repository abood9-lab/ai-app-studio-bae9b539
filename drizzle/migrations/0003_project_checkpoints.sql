CREATE TABLE public.project_checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id text NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL,
  label text NOT NULL DEFAULT '' CHECK (char_length(label) <= 200),
  files jsonb NOT NULL DEFAULT '{}'::jsonb,
  file_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX project_checkpoints_project_created_idx ON public.project_checkpoints (project_id, created_at DESC);
GRANT SELECT, INSERT, DELETE ON public.project_checkpoints TO authenticated;
GRANT ALL ON public.project_checkpoints TO service_role;
ALTER TABLE public.project_checkpoints ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own checkpoints" ON public.project_checkpoints FOR ALL TO authenticated USING ((select auth.uid()) = owner_id) WITH CHECK ((select auth.uid()) = owner_id);