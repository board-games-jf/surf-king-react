-- Run only against the isolated CI PostgreSQL fixture.
DO $$
BEGIN
    IF has_schema_privilege('anon', 'surf_king_private', 'USAGE')
       OR has_schema_privilege('authenticated', 'surf_king_private', 'USAGE')
       OR has_table_privilege('anon', 'surf_king_private.online_checkpoint', 'SELECT')
       OR has_table_privilege('authenticated', 'surf_king_private.online_checkpoint', 'SELECT')
       OR has_table_privilege('surf_king_runtime', 'surf_king_private.online_checkpoint', 'INSERT')
       OR has_table_privilege('surf_king_runtime', 'surf_king_private.online_checkpoint', 'DELETE') THEN
        RAISE EXCEPTION 'Unexpected database grants';
    END IF;
END $$;
SET ROLE surf_king_runtime;
DO $$
DECLARE affected integer;
BEGIN
    UPDATE surf_king_private.online_checkpoint
        SET generation = generation + 1, checkpoint = '{"schemaVersion":1,"rooms":[]}'
        WHERE singleton = true AND generation = 0;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 1 THEN RAISE EXCEPTION 'Initial CAS failed'; END IF;
    UPDATE surf_king_private.online_checkpoint
        SET generation = generation + 1, checkpoint = '{"schemaVersion":1,"rooms":[]}'
        WHERE singleton = true AND generation = 0;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN RAISE EXCEPTION 'Stale CAS accepted'; END IF;
    IF (SELECT generation FROM surf_king_private.online_checkpoint WHERE singleton) <> 1 THEN
        RAISE EXCEPTION 'Committed generation missing';
    END IF;
    BEGIN
        UPDATE surf_king_private.online_checkpoint SET checkpoint = '{"schemaVersion":1}' WHERE singleton;
        RAISE EXCEPTION 'Invalid checkpoint accepted';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
END $$;
RESET ROLE;
SET ROLE authenticated;
DO $$
BEGIN
    BEGIN
        PERFORM checkpoint FROM surf_king_private.online_checkpoint;
        RAISE EXCEPTION 'Browser role accessed private checkpoint';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
END $$;
RESET ROLE;
