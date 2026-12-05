ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS pinned boolean NOT NULL DEFAULT false;
ALTER TABLE public.chats ADD COLUMN IF NOT EXISTS folder text CHECK (char_length(folder) <= 80);
CREATE POLICY "Own chat image uploads" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Own chat image reads" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);
CREATE POLICY "Own chat image deletes" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'chat-images' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);