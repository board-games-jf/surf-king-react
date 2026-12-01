-- Review/isolated-test fixture, NOT an applied Supabase migration.
-- Requires pre-created least-privilege group role surf_king_runtime.
-- The operator owns the schema; runtime can only read and update one row.
BEGIN;
CREATE SCHEMA surf_king_private;
REVOKE ALL ON SCHEMA surf_king_private FROM PUBLIC, anon, authenticated;
CREATE TABLE surf_king_private.online_checkpoint (
    singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
    generation bigint NOT NULL CHECK (generation BETWEEN 0 AND 9007199254740991),
    checkpoint jsonb NOT NULL CHECK ((
        jsonb_typeof(checkpoint) = 'object'
        AND checkpoint->>'schemaVersion' = '1'
        AND jsonb_typeof(checkpoint->'rooms') = 'array'
        AND jsonb_array_length(checkpoint->'rooms') <= 64
        AND octet_length(checkpoint::text) <= 8388608
    ) IS TRUE)
);
ALTER TABLE surf_king_private.online_checkpoint ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE surf_king_private.online_checkpoint FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA surf_king_private TO surf_king_runtime;
GRANT SELECT, UPDATE (generation, checkpoint) ON surf_king_private.online_checkpoint TO surf_king_runtime;
CREATE POLICY runtime_read ON surf_king_private.online_checkpoint
    FOR SELECT TO surf_king_runtime USING (singleton);
CREATE POLICY runtime_write ON surf_king_private.online_checkpoint
    FOR UPDATE TO surf_king_runtime USING (singleton) WITH CHECK (singleton);
INSERT INTO surf_king_private.online_checkpoint (singleton, generation, checkpoint)
    VALUES (true, 0, '{"schemaVersion":1,"rooms":[]}');
COMMIT;
