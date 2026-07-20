require('dotenv').config({path: '../.env'});
const pool = require('../server/db');

const migrationSql = `
DO $$
DECLARE
    r RECORD;
    t_name text;
BEGIN
    -- 1. Add deleted_at column to all user tables in public schema if not exists
    FOR r IN (
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
          AND table_name NOT IN ('pg_stat_statements', 'push_subscriptions')
    ) LOOP
        t_name := r.table_name;
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns 
            WHERE table_schema = 'public' AND table_name = t_name AND column_name = 'deleted_at'
        ) THEN
            EXECUTE format('ALTER TABLE public.%I ADD COLUMN deleted_at TIMESTAMP DEFAULT NULL', t_name);
            RAISE NOTICE 'Added deleted_at column to table %', t_name;
        END IF;
    END LOOP;
END $$;

-- 2. Create the soft delete cascade trigger function
CREATE OR REPLACE FUNCTION cascade_soft_delete_trigger()
RETURNS TRIGGER AS $$
DECLARE
    r RECORD;
    child_table_name text;
    child_col_name text;
    parent_col_name text;
    val_to_match text;
    has_deleted_at_col boolean;
BEGIN
    -- Detect if deleted_at transitioned from NULL to a timestamp
    IF (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL) THEN
        
        -- A. Cascade using formal database foreign key constraints
        FOR r IN (
            SELECT DISTINCT
                kcu.table_name AS child_table,
                kcu.column_name AS child_column,
                ccu.column_name AS parent_column
            FROM information_schema.table_constraints AS tc
            JOIN information_schema.key_column_usage AS kcu
                ON tc.constraint_name = kcu.constraint_name
                AND tc.table_schema = kcu.table_schema
            JOIN information_schema.referential_constraints AS rc
                ON tc.constraint_name = rc.constraint_name
            JOIN information_schema.constraint_column_usage AS ccu
                ON rc.unique_constraint_name = ccu.constraint_name
                AND rc.unique_constraint_schema = ccu.table_schema
            WHERE tc.constraint_type = 'FOREIGN KEY'
              AND ccu.table_name = TG_TABLE_NAME
        ) LOOP
            child_table_name := r.child_table;
            child_col_name := r.child_column;
            parent_col_name := r.parent_column;
            
            -- Dynamic retrieval of the parent key value
            EXECUTE format('SELECT ($1).%I::text', parent_col_name) USING NEW INTO val_to_match;
            
            IF val_to_match IS NOT NULL THEN
                -- Check if child table has deleted_at column
                SELECT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_schema = 'public' AND table_name = child_table_name AND column_name = 'deleted_at'
                ) INTO has_deleted_at_col;
                
                IF has_deleted_at_col THEN
                    EXECUTE format(
                        'UPDATE public.%I SET deleted_at = $1 WHERE %I = $2 AND deleted_at IS NULL',
                        child_table_name, child_col_name
                    ) USING NEW.deleted_at, val_to_match;
                END IF;
            END IF;
        END LOOP;
        
        -- B. Cascade using logical request relationships
        IF TG_TABLE_NAME = 'request' THEN
            val_to_match := NEW.request_id;
            IF val_to_match IS NOT NULL THEN
                FOR child_table_name IN 
                    SELECT unnest(ARRAY['expense', 'payment', 'invoice', 'mtr', 'service', 'asset', 'comment', 'contract'])
                LOOP
                    SELECT EXISTS (
                        SELECT 1 FROM information_schema.columns 
                        WHERE table_schema = 'public' AND table_name = child_table_name AND column_name = 'deleted_at'
                    ) INTO has_deleted_at_col;
                    
                    IF has_deleted_at_col THEN
                        EXECUTE format(
                            'UPDATE public.%I SET deleted_at = $1 WHERE request = $2 AND deleted_at IS NULL',
                            child_table_name
                        ) USING NEW.deleted_at, val_to_match;
                    END IF;
                END LOOP;
            END IF;
        END IF;
        
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 3. Apply the trigger to all tables that have the deleted_at column
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN (
        SELECT table_name 
        FROM information_schema.columns 
        WHERE column_name = 'deleted_at' AND table_schema = 'public'
    ) LOOP
        EXECUTE format('DROP TRIGGER IF EXISTS trg_cascade_soft_delete ON public.%I', r.table_name);
        EXECUTE format('CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION cascade_soft_delete_trigger()', r.table_name);
    END LOOP;
END $$;
`;

async function run() {
  try {
    console.log("Running soft-delete migration...");
    await pool.query(migrationSql);
    console.log("Soft-delete migration successfully completed!");
  } catch (err) {
    console.error("Migration failed:", err);
  } finally {
    pool.end();
  }
}
setTimeout(run, 1000);
