-- Synced Tageswort documents: settings, prayer progress, liturgy plans, and saved prayers.
-- Run this in the Supabase SQL editor. It is safe to run again.

CREATE TABLE IF NOT EXISTS public.user_documents (
    user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users (id) ON DELETE CASCADE,
    key text NOT NULL CHECK (key ~ '^tageswort\.[a-z0-9._-]{1,100}$'),
    value jsonb NOT NULL CHECK (octet_length(value::text) <= 65536),
    modified_at timestamptz NOT NULL,
    PRIMARY KEY (user_id, key)
);

ALTER TABLE public.user_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_documents FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_documents TO authenticated;

DROP POLICY IF EXISTS "Readers manage their own documents" ON public.user_documents;
CREATE POLICY "Readers manage their own documents" ON public.user_documents
    FOR ALL TO authenticated
    USING ((SELECT auth.uid()) = user_id)
    WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE OR REPLACE FUNCTION public.keep_newest_document() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
    -- A device with a fast clock must not win every later comparison.
    NEW.modified_at := least(NEW.modified_at, now());
    IF TG_OP = 'UPDATE' THEN
        IF NEW.modified_at < OLD.modified_at THEN
            RETURN NULL;
        END IF;
    ELSIF NOT EXISTS (SELECT 1 FROM public.user_documents WHERE user_id = NEW.user_id AND key = NEW.key)
        AND (SELECT count(*) FROM public.user_documents WHERE user_id = NEW.user_id) >= 500 THEN
        RAISE EXCEPTION 'An account can hold 500 documents';
    END IF;
    -- A few accounts must not be able to fill the database for everyone.
    IF octet_length(NEW.value::text) + (
        SELECT coalesce(sum(octet_length(value::text)), 0) FROM public.user_documents
        WHERE user_id = NEW.user_id AND key <> NEW.key
    ) > 1048576 THEN
        RAISE EXCEPTION 'An account can hold 1 MB of documents';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS keep_newest_document ON public.user_documents;
CREATE TRIGGER keep_newest_document BEFORE INSERT OR UPDATE ON public.user_documents
    FOR EACH ROW EXECUTE FUNCTION public.keep_newest_document();

-- Readers can delete their account. Their documents go with it.
CREATE OR REPLACE FUNCTION public.delete_account() RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
    DELETE FROM auth.users WHERE id = (SELECT auth.uid());
$$;
REVOKE ALL ON FUNCTION public.delete_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_account() TO authenticated;

-- New Supabase projects can include rls_auto_enable(), an event trigger that
-- switches on row level security for new tables. It shouldn't be callable over
-- the API. Postgres grants EXECUTE to PUBLIC by default, so revoke it there too.
DO $$
BEGIN
    IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
        REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
    END IF;
END;
$$;
