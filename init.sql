--
-- PostgreSQL database dump
--

\restrict vXvN0OHSRZ0ZPFWT3ybNjk5CWgdlaucHIhW3eaZggdCCCP8OcGJsWeDOdDUvd8b

-- Dumped from database version 18.4 (Debian 18.4-1.pgdg13+1)
-- Dumped by pg_dump version 18.4 (Debian 18.4-1.pgdg13+1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: pg_database_owner
--

COMMENT ON SCHEMA public IS '';


--
-- Name: postgres_fdw; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS postgres_fdw WITH SCHEMA public;


--
-- Name: EXTENSION postgres_fdw; Type: COMMENT; Schema: -; Owner: 
--

COMMENT ON EXTENSION postgres_fdw IS 'foreign-data wrapper for remote PostgreSQL servers';


--
-- Name: audit_log_trigger(); Type: FUNCTION; Schema: public; Owner: teraxadmin
--

CREATE FUNCTION public.audit_log_trigger() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
  DECLARE
      v_pk_col TEXT;
      v_record_id TEXT;
      v_action TEXT;
      user_val TEXT;
      changed_fields JSONB;
  BEGIN
      -- Query the primary key column name dynamically from postgres catalogs
      SELECT a.attname INTO v_pk_col
      FROM pg_index i
      JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = ANY(i.indkey)
      WHERE i.indrelid = TG_RELID AND i.indisprimary
      LIMIT 1;

      IF v_pk_col IS NULL THEN
          v_pk_col := 'id'; -- Fallback
      END IF;

      -- Resolve the record_id based on operation
      IF (TG_OP = 'DELETE') THEN
          v_record_id := COALESCE(to_jsonb(OLD) ->> v_pk_col, 'unknown');
      ELSE
          v_record_id := COALESCE(to_jsonb(NEW) ->> v_pk_col, 'unknown');
      END IF;

      -- Resolve the user executing the change
      BEGIN
          user_val := current_setting('app.current_user', true);
      EXCEPTION WHEN OTHERS THEN
          user_val := NULL;
      END;

      IF user_val IS NULL OR user_val = '' THEN
          IF (TG_OP = 'DELETE') THEN
              user_val := COALESCE(OLD.updated_by, OLD.created_by, 'system');
          ELSE
              user_val := COALESCE(NEW.updated_by, NEW.created_by, 'system');
          END IF;
      END IF;

      IF (TG_OP = 'INSERT') THEN
          v_action := 'created record';
          
          SELECT jsonb_object_agg(key, jsonb_build_object('old', null, 'new', value)) INTO changed_fields
          FROM jsonb_each(to_jsonb(NEW))
          WHERE key NOT IN ('log', 'updated_date', 'updated_by', 'created_date', 'created_by') AND value IS NOT NULL;

          INSERT INTO audit_logs (table_name, record_id, action, changes, changed_by)
          VALUES (TG_TABLE_NAME, v_record_id, v_action, COALESCE(changed_fields, '{}'::jsonb), user_val);

      ELSIF (TG_OP = 'UPDATE') THEN
          v_action := 'updated record';
          
          -- Set updated_date automatically in NEW record if columns exist
          BEGIN
              NEW.updated_date := CURRENT_TIMESTAMP;
          EXCEPTION WHEN OTHERS THEN
              -- Ignore if column doesn't exist
          END;

          SELECT jsonb_object_agg(key, jsonb_build_object('old', old_val, 'new', new_val)) INTO changed_fields
          FROM (
              SELECT o.key, o.value as old_val, n.value as new_val
              FROM jsonb_each(to_jsonb(OLD)) o
              JOIN jsonb_each(to_jsonb(NEW)) n ON o.key = n.key
              WHERE o.value IS DISTINCT FROM n.value
                AND o.key NOT IN ('log', 'updated_date', 'updated_by', 'created_date', 'created_by')
          ) t;

          IF changed_fields IS NOT NULL AND changed_fields != '{}'::jsonb THEN
              INSERT INTO audit_logs (table_name, record_id, action, changes, changed_by)
              VALUES (TG_TABLE_NAME, v_record_id, v_action, changed_fields, user_val);
          END IF;

      ELSIF (TG_OP = 'DELETE') THEN
          v_action := 'deleted record';
          
          -- Storing the entire old record state as the changes payload during delete
          INSERT INTO audit_logs (table_name, record_id, action, changes, changed_by)
          VALUES (TG_TABLE_NAME, v_record_id, v_action, to_jsonb(OLD), user_val);
          
          RETURN OLD;
      END IF;

      RETURN NEW;
  END;
  $$;


ALTER FUNCTION public.audit_log_trigger() OWNER TO teraxadmin;

--
-- Name: cascade_soft_delete_trigger(); Type: FUNCTION; Schema: public; Owner: teraxadmin
--

CREATE FUNCTION public.cascade_soft_delete_trigger() RETURNS trigger
    LANGUAGE plpgsql
    AS $_$
  DECLARE
      r RECORD;
      child_table_name text;
      child_col_name text;
      parent_col_name text;
      val_to_match text;
      has_deleted_at_col boolean;
  BEGIN
      IF (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL) THEN
          -- Cascade using database foreign key constraints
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
              
              EXECUTE format('SELECT ($1).%I::text', parent_col_name) USING NEW INTO val_to_match;
              
              IF val_to_match IS NOT NULL THEN
                  SELECT EXISTS (
                      SELECT 1 FROM information_schema.columns 
                      WHERE table_schema = current_schema() AND table_name = child_table_name AND column_name = 'deleted_at'
                  ) INTO has_deleted_at_col;
                  
                  IF has_deleted_at_col THEN
                      EXECUTE format(
                          'UPDATE %I SET deleted_at = $1 WHERE %I = $2 AND deleted_at IS NULL',
                          child_table_name, child_col_name
                      ) USING NEW.deleted_at, val_to_match;
                  END IF;
              END IF;
          END LOOP;
          
          -- Cascade using logical request relationships
          IF TG_TABLE_NAME = 'request' THEN
              val_to_match := NEW.request_id;
              IF val_to_match IS NOT NULL THEN
                  FOR child_table_name IN 
                      SELECT unnest(ARRAY['expense', 'payment', 'invoice', 'mtr', 'service', 'asset', 'comment', 'contract'])
                  LOOP
                      SELECT EXISTS (
                          SELECT 1 FROM information_schema.columns 
                          WHERE table_schema = current_schema() AND table_name = child_table_name AND column_name = 'deleted_at'
                      ) INTO has_deleted_at_col;
                      
                      IF has_deleted_at_col THEN
                          EXECUTE format(
                              'UPDATE %I SET deleted_at = $1 WHERE request = $2 AND deleted_at IS NULL',
                              child_table_name
                          ) USING NEW.deleted_at, val_to_match;
                      END IF;
                  END LOOP;
              END IF;
          END IF;
      ELSIF (OLD.deleted_at IS NOT NULL AND NEW.deleted_at IS NULL) THEN
          -- Cascade restore using database foreign key constraints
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
              
              EXECUTE format('SELECT ($1).%I::text', parent_col_name) USING NEW INTO val_to_match;
              
              IF val_to_match IS NOT NULL THEN
                  SELECT EXISTS (
                      SELECT 1 FROM information_schema.columns 
                      WHERE table_schema = current_schema() AND table_name = child_table_name AND column_name = 'deleted_at'
                  ) INTO has_deleted_at_col;
                  
                  IF has_deleted_at_col THEN
                      EXECUTE format(
                          'UPDATE %I SET deleted_at = NULL WHERE %I = $1 AND deleted_at IS NOT NULL',
                          child_table_name, child_col_name
                      ) USING val_to_match;
                  END IF;
              END IF;
          END LOOP;
          
          -- Cascade restore using logical request relationships
          IF TG_TABLE_NAME = 'request' THEN
              val_to_match := NEW.request_id;
              IF val_to_match IS NOT NULL THEN
                  FOR child_table_name IN 
                      SELECT unnest(ARRAY['expense', 'payment', 'invoice', 'mtr', 'service', 'asset', 'comment', 'contract'])
                  LOOP
                      SELECT EXISTS (
                          SELECT 1 FROM information_schema.columns 
                          WHERE table_schema = current_schema() AND table_name = child_table_name AND column_name = 'deleted_at'
                      ) INTO has_deleted_at_col;
                      
                      IF has_deleted_at_col THEN
                          EXECUTE format(
                              'UPDATE %I SET deleted_at = NULL WHERE request = $1 AND deleted_at IS NOT NULL',
                              child_table_name
                          ) USING val_to_match;
                      END IF;
                  END LOOP;
              END IF;
          END IF;
      END IF;
      RETURN NEW;
  END;
  $_$;


ALTER FUNCTION public.cascade_soft_delete_trigger() OWNER TO teraxadmin;

--
-- Name: safe_parse_jsonb(text); Type: FUNCTION; Schema: public; Owner: teraxadmin
--

CREATE FUNCTION public.safe_parse_jsonb(val text) RETURNS jsonb
    LANGUAGE plpgsql
    AS $$
  BEGIN
      RETURN val::jsonb;
  EXCEPTION WHEN OTHERS THEN
      RETURN jsonb_build_object(
          'timestamp', to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
          'user', 'system',
          'action', val,
          'changes', '{}'::jsonb
      );
  END;
  $$;


ALTER FUNCTION public.safe_parse_jsonb(val text) OWNER TO teraxadmin;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.account (
    account_id character varying(50) NOT NULL,
    account_name text,
    type character varying(100),
    currency text,
    account_infor text,
    account_status character varying(100),
    account_number text,
    bank_name text,
    exchange_rate integer,
    transaction_managed_by text,
    finance_control text,
    company_entity text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.account OWNER TO teraxadmin;

--
-- Name: action_rules_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.action_rules_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.action_rules_id_seq OWNER TO teraxadmin;

--
-- Name: action_rules; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.action_rules (
    id integer DEFAULT nextval('public.action_rules_id_seq'::regclass) NOT NULL,
    action_id text,
    view_name text,
    levels text,
    positions text,
    roles text,
    exceptions text,
    description text,
    display_name text,
    display boolean DEFAULT true,
    deleted_at timestamp without time zone
);


ALTER TABLE public.action_rules OWNER TO teraxadmin;

--
-- Name: asset; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.asset (
    office_asset_id character varying(50) NOT NULL,
    asset_name text,
    request text,
    identity_number text,
    type character varying(100),
    qty integer,
    status character varying(100),
    purchase_date date,
    purchase_cost text,
    currency text,
    exchange_rate text,
    current_owner text,
    location text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    value_in_base_currency numeric,
    deleted_at timestamp without time zone
);


ALTER TABLE public.asset OWNER TO teraxadmin;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.audit_logs (
    id bigint NOT NULL,
    table_name character varying(100) NOT NULL,
    record_id character varying(100) NOT NULL,
    action character varying(50) NOT NULL,
    changes jsonb,
    changed_by character varying(100),
    tx_id bigint DEFAULT txid_current(),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    deleted_at timestamp without time zone
);


ALTER TABLE public.audit_logs OWNER TO teraxadmin;

--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.audit_logs_id_seq OWNER TO teraxadmin;

--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


--
-- Name: cms_tenant_info; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.cms_tenant_info (
    id integer NOT NULL,
    tenant_domain text NOT NULL,
    tenant_api_key text NOT NULL,
    customer_id text,
    plan_id text,
    plan_name text,
    billing_status text,
    next_payment_date date,
    super_admin_email text,
    subscription_start_date date,
    subscription_status text,
    last_billing_amount numeric(15,2),
    last_sync_signature text,
    last_sync_timestamp bigint,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    deleted_at timestamp without time zone,
    user_limit integer
);


ALTER TABLE public.cms_tenant_info OWNER TO teraxadmin;

--
-- Name: cms_tenant_info_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.cms_tenant_info_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.cms_tenant_info_id_seq OWNER TO teraxadmin;

--
-- Name: cms_tenant_info_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.cms_tenant_info_id_seq OWNED BY public.cms_tenant_info.id;


--
-- Name: column_permissions; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.column_permissions (
    id integer NOT NULL,
    table_name text NOT NULL,
    column_name text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    levels text,
    positions text,
    roles text,
    exceptions text,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.column_permissions OWNER TO teraxadmin;

--
-- Name: column_permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.column_permissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.column_permissions_id_seq OWNER TO teraxadmin;

--
-- Name: column_permissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.column_permissions_id_seq OWNED BY public.column_permissions.id;


--
-- Name: comment; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.comment (
    comment_id character varying(255) NOT NULL,
    request character varying(255),
    comment text,
    file text,
    link text,
    comment_by character varying(255),
    comment_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    reply_to character varying(255),
    tag text,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    created_by character varying(255),
    updated_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by character varying(255),
    logs jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.comment OWNER TO teraxadmin;

--
-- Name: company; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.company (
    company_id character varying NOT NULL,
    company_shortname character varying,
    company_fullname character varying,
    type character varying,
    logo character varying,
    website character varying,
    address text,
    country character varying,
    city character varying,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    state text,
    province text,
    deleted_at timestamp without time zone
);


ALTER TABLE public.company OWNER TO teraxadmin;

--
-- Name: contact; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.contact (
    contact_id character varying NOT NULL,
    name character varying,
    title character varying,
    email character varying,
    mobile_no character varying,
    gen character varying,
    birthday date,
    company_id character varying,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.contact OWNER TO teraxadmin;

--
-- Name: contract; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.contract (
    contract_id character varying(50) NOT NULL,
    request text,
    my_company integer,
    contract_owner text,
    type character varying(100),
    contractor integer,
    project text,
    contractspood_no text,
    contract_name_or_description text,
    contract_signed_date date,
    value_before_vat numeric,
    vat_value numeric,
    currency text,
    exchance_rate numeric,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.contract OWNER TO teraxadmin;

--
-- Name: customize; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.customize (
    id integer NOT NULL,
    setting_name character varying(100) NOT NULL,
    font_family character varying(100),
    font_size character varying(20),
    text_color character varying(20),
    bg_color character varying(20),
    menu_icons jsonb,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.customize OWNER TO teraxadmin;

--
-- Name: department; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.department (
    department_id character varying NOT NULL,
    department_name character varying,
    manager_email character varying,
    company_id character varying,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.department OWNER TO teraxadmin;

--
-- Name: employee; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.employee (
    full_name character varying,
    picture bytea,
    gen character varying,
    "position" character varying,
    employee_level character varying,
    company_id character varying,
    department_id character varying,
    status character varying,
    direct_manager character varying,
    role character varying,
    location_base character varying,
    email character varying,
    phone character varying,
    address text,
    emergency_contact_name character varying,
    emergency_contact_phone character varying,
    social_insurance_code character varying,
    pit_code character varying,
    start_date date,
    end_date date,
    bank_account character varying,
    bank_name character varying,
    bank_city character varying,
    sow text,
    avatar bytea,
    password character varying,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone,
    employee_id character varying(50) NOT NULL,
    username character varying(100),
    app_user_enabled boolean DEFAULT true NOT NULL
);


ALTER TABLE public.employee OWNER TO teraxadmin;

--
-- Name: COLUMN employee.app_user_enabled; Type: COMMENT; Schema: public; Owner: teraxadmin
--

COMMENT ON COLUMN public.employee.app_user_enabled IS 'Controls whether employee can use the app. TRUE = enabled (default). FALSE = disabled by Super Admin. Independent of the status column (Active/Inactive) which tracks employment status.';


--
-- Name: exception_rules; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.exception_rules (
    id integer NOT NULL,
    name text,
    table_name text,
    levels text,
    positions text,
    roles text,
    exceptions text,
    deleted_at timestamp without time zone
);


ALTER TABLE public.exception_rules OWNER TO teraxadmin;

--
-- Name: exception_rules_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.exception_rules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.exception_rules_id_seq OWNER TO teraxadmin;

--
-- Name: exception_rules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.exception_rules_id_seq OWNED BY public.exception_rules.id;


--
-- Name: expense; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.expense (
    expense_id character varying(50) NOT NULL,
    request text,
    expense text,
    description text,
    employee text,
    value_before_vat numeric,
    vat_value numeric,
    currency text,
    exchange_rate integer,
    expense_type character varying(100),
    cost_type character varying(100),
    created_date date,
    created_by character varying(50),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.expense OWNER TO teraxadmin;

--
-- Name: finance; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.finance (
    id bigint NOT NULL,
    account_code character varying(50) NOT NULL,
    account_type character varying(100),
    account_name character varying(255) NOT NULL,
    description text,
    example text,
    deleted_at timestamp without time zone
);


ALTER TABLE public.finance OWNER TO teraxadmin;

--
-- Name: finance_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

ALTER TABLE public.finance ALTER COLUMN id ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.finance_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: invoice; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.invoice (
    invoice_id character varying(50) NOT NULL,
    request text,
    contract_id character varying(50),
    my_company text,
    invoice_type character varying(100),
    counter_party text,
    invoice_no text,
    description text,
    invoice_date date,
    invoice_status character varying(100),
    payment_method text,
    value_before_vat numeric,
    vat_value text,
    currency text,
    exchange_rate integer,
    attached_file text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    invoice_request text,
    deleted_at timestamp without time zone
);


ALTER TABLE public.invoice OWNER TO teraxadmin;

--
-- Name: mtr; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.mtr (
    transaction_id character varying(50) NOT NULL,
    account text,
    transaction_date date,
    transaction_type character varying(100),
    description text,
    amount numeric,
    exchange_rate integer,
    note text,
    status character varying(100),
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    request text,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.mtr OWNER TO teraxadmin;

--
-- Name: my_company; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.my_company (
    my_company_id character varying NOT NULL,
    company_shortname character varying,
    company_fullname character varying,
    logo bytea,
    tax_code character varying,
    website character varying,
    address text,
    country character varying,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    city text,
    base_currency text,
    currency_list text,
    state text,
    province text,
    deleted_at timestamp without time zone
);


ALTER TABLE public.my_company OWNER TO teraxadmin;

--
-- Name: my_location; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.my_location (
    my_location_id text NOT NULL,
    location_code text,
    type text,
    address text,
    my_company text,
    responsible_employee text,
    status text,
    created_by text,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by text,
    updated_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.my_location OWNER TO teraxadmin;

--
-- Name: my_product_and_service; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.my_product_and_service (
    id integer NOT NULL,
    psid text,
    ps_name text,
    type character varying(100),
    vendor text,
    sale_credit numeric,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.my_product_and_service OWNER TO teraxadmin;

--
-- Name: my_product_and_service_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.my_product_and_service_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.my_product_and_service_id_seq OWNER TO teraxadmin;

--
-- Name: my_product_and_service_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.my_product_and_service_id_seq OWNED BY public.my_product_and_service.id;


--
-- Name: notification; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.notification (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    title character varying(255),
    body text,
    link character varying(512),
    is_read boolean DEFAULT false,
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    deleted_at timestamp without time zone,
    is_pinned boolean DEFAULT false,
    is_flagged boolean DEFAULT false,
    flagged_note text,
    user_employee_id character varying(100)
);


ALTER TABLE public.notification OWNER TO teraxadmin;

--
-- Name: operation_program; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.operation_program (
    oper_id character varying(50) NOT NULL,
    expense_code text,
    expense_name text,
    expense_type character varying(100),
    description text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.operation_program OWNER TO teraxadmin;

--
-- Name: oppotunity; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.oppotunity (
    project_id character varying(50) NOT NULL,
    project_name text,
    enduser integer,
    estimated_revenue numeric,
    currency text,
    exchange_rate integer,
    status character varying(100),
    stage text,
    sources text,
    close_date date,
    sale_lead text,
    created_by text,
    create_date date,
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.oppotunity OWNER TO teraxadmin;

--
-- Name: payment; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.payment (
    payment_id character varying(50) NOT NULL,
    request text,
    contractspood text,
    my_company text,
    payment_type character varying(100),
    counter_party text,
    company text,
    employee text,
    payment_description text,
    payment_period integer,
    due_date date,
    value numeric,
    currency text,
    exchange_rate integer,
    payment_method text,
    bank_info text,
    payment_status character varying(100),
    payment_date date,
    transaction_id character varying(50),
    payment_request text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.payment OWNER TO teraxadmin;

--
-- Name: permission_exceptions; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.permission_exceptions (
    id integer NOT NULL,
    permission_id integer,
    email text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.permission_exceptions OWNER TO teraxadmin;

--
-- Name: permission_exceptions_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.permission_exceptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permission_exceptions_id_seq OWNER TO teraxadmin;

--
-- Name: permission_exceptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.permission_exceptions_id_seq OWNED BY public.permission_exceptions.id;


--
-- Name: permission_levels; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.permission_levels (
    id integer NOT NULL,
    permission_id integer,
    level text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.permission_levels OWNER TO teraxadmin;

--
-- Name: permission_levels_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.permission_levels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permission_levels_id_seq OWNER TO teraxadmin;

--
-- Name: permission_levels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.permission_levels_id_seq OWNED BY public.permission_levels.id;


--
-- Name: permission_positions; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.permission_positions (
    id integer NOT NULL,
    permission_id integer,
    "position" text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.permission_positions OWNER TO teraxadmin;

--
-- Name: permission_positions_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.permission_positions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permission_positions_id_seq OWNER TO teraxadmin;

--
-- Name: permission_positions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.permission_positions_id_seq OWNED BY public.permission_positions.id;


--
-- Name: permission_roles; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.permission_roles (
    id integer NOT NULL,
    permission_id integer,
    role text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.permission_roles OWNER TO teraxadmin;

--
-- Name: permission_roles_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.permission_roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permission_roles_id_seq OWNER TO teraxadmin;

--
-- Name: permission_roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.permission_roles_id_seq OWNED BY public.permission_roles.id;


--
-- Name: policy_and_program; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.policy_and_program (
    policy_id character varying NOT NULL,
    policy_type character varying,
    policy_name character varying,
    description text,
    procedure_file character varying,
    procedure_link character varying,
    tier1_approval character varying,
    tier2_approval character varying,
    tier3_approval character varying,
    approval_level character varying,
    policy_lead character varying,
    sr_owner character varying,
    elements text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    company_id text DEFAULT '1'::text,
    department_id text,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone,
    coordinator text,
    priority character varying(50),
    subscription text,
    server text
);


ALTER TABLE public.policy_and_program OWNER TO teraxadmin;

--
-- Name: project; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.project (
    project_id character varying(50) NOT NULL,
    fy_recognized integer,
    note text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    deleted_at timestamp without time zone
);


ALTER TABLE public.project OWNER TO teraxadmin;

--
-- Name: push_subscriptions; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.push_subscriptions (
    id integer NOT NULL,
    endpoint text NOT NULL,
    p256dh text NOT NULL,
    auth text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP,
    user_employee_id character varying(100)
);


ALTER TABLE public.push_subscriptions OWNER TO teraxadmin;

--
-- Name: push_subscriptions_id_seq; Type: SEQUENCE; Schema: public; Owner: teraxadmin
--

CREATE SEQUENCE public.push_subscriptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.push_subscriptions_id_seq OWNER TO teraxadmin;

--
-- Name: push_subscriptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: teraxadmin
--

ALTER SEQUENCE public.push_subscriptions_id_seq OWNED BY public.push_subscriptions.id;


--
-- Name: request; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.request (
    request_id character varying(50) NOT NULL,
    request_type character varying(100),
    sr_creater text,
    requester text,
    description text,
    tier_1_approval text,
    tier_1_status character varying(100),
    tier_1_update_date timestamp without time zone,
    tier_2_approval text,
    tier_2_status character varying(100),
    tier_2_update_date timestamp without time zone,
    tier_3_approval text,
    tier_3_status character varying(100),
    tier_3_update_date timestamp without time zone,
    sr_created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    policy_lead text,
    sr_owner text[],
    sr_status character varying(100),
    sr_submitted_date timestamp without time zone,
    sr_close_date timestamp without time zone,
    process_status character varying(100),
    process_start_date timestamp without time zone,
    process_end_date timestamp without time zone,
    approval_level text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    approval_flow jsonb,
    rating jsonb,
    log jsonb DEFAULT '[]'::jsonb,
    company_id character varying,
    elements text[],
    deleted_at timestamp without time zone,
    subdomain text,
    is_support boolean DEFAULT false
);


ALTER TABLE public.request OWNER TO teraxadmin;

--
-- Name: request_watches; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.request_watches (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    request_id character varying(255) NOT NULL,
    is_watching boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    deleted_at timestamp without time zone,
    user_employee_id character varying(100)
);


ALTER TABLE public.request_watches OWNER TO teraxadmin;

--
-- Name: service; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.service (
    service_id character varying(50) NOT NULL,
    request text,
    service_type character varying(100),
    service_name text,
    status character varying(100),
    start_date date,
    end_date date,
    note text,
    fy text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    my_company character varying(50),
    deleted_at timestamp without time zone
);


ALTER TABLE public.service OWNER TO teraxadmin;

--
-- Name: system_setup; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.system_setup (
    key text NOT NULL,
    value text,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    deleted_at timestamp without time zone
);


ALTER TABLE public.system_setup OWNER TO teraxadmin;

--
-- Name: ticket; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.ticket (
    ticket_id character varying(50) NOT NULL,
    ticket_type character varying(100),
    sr_creater text,
    requester text,
    description text,
    tier_1_approval text,
    tier_1_status character varying(100),
    tier_1_update_date timestamp without time zone,
    tier_2_approval text,
    tier_2_status character varying(100),
    tier_2_update_date timestamp without time zone,
    tier_3_approval text,
    tier_3_status character varying(100),
    tier_3_update_date timestamp without time zone,
    sr_start_date timestamp without time zone,
    policy_lead text,
    sr_coordinator text[],
    sr_status character varying(100) DEFAULT 'Draft'::character varying,
    sr_created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    sr_close_date timestamp without time zone,
    process_status character varying(100) DEFAULT 'Not started yet'::character varying,
    process_start_date timestamp without time zone,
    process_end_date timestamp without time zone,
    approval_level text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log jsonb DEFAULT '[]'::jsonb,
    rating jsonb,
    processing_flow jsonb,
    subdomain text,
    deleted_at timestamp without time zone
);


ALTER TABLE public.ticket OWNER TO teraxadmin;

--
-- Name: ticket_comment; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.ticket_comment (
    comment_id uuid DEFAULT gen_random_uuid() NOT NULL,
    ticket text,
    comment text,
    file text,
    link text,
    comment_by text,
    comment_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    reply_to text,
    tag text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_by character varying(50),
    updated_date timestamp without time zone,
    deleted_at timestamp without time zone
);


ALTER TABLE public.ticket_comment OWNER TO teraxadmin;

--
-- Name: ticket_type; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.ticket_type (
    ticket_type_id character varying NOT NULL,
    ticket_name character varying NOT NULL,
    ticket_type character varying,
    ticket_lead character varying,
    sr_owner character varying,
    coordinator character varying,
    tier_1_engineer character varying,
    tier_2_engineer character varying,
    tier_3_engineer character varying,
    processing_tier character varying(50) DEFAULT 'Tier 3'::character varying,
    priority character varying(50) DEFAULT 'Medium'::character varying,
    subscription character varying,
    server character varying,
    ticket_link character varying,
    ticket_file character varying,
    description text,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    updated_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    deleted_at timestamp without time zone
);


ALTER TABLE public.ticket_type OWNER TO teraxadmin;

--
-- Name: uploaded_files; Type: TABLE; Schema: public; Owner: teraxadmin
--

CREATE TABLE public.uploaded_files (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    table_name character varying(100) NOT NULL,
    record_id character varying(100) NOT NULL,
    column_name character varying(100) NOT NULL,
    file_name character varying(255) NOT NULL,
    mime_type character varying(100) NOT NULL,
    file_path character varying(512) NOT NULL,
    uploaded_by character varying(100) NOT NULL,
    uploaded_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP,
    deleted_at timestamp without time zone
);


ALTER TABLE public.uploaded_files OWNER TO teraxadmin;

--
-- Name: v_finance; Type: VIEW; Schema: public; Owner: teraxadmin
--

CREATE VIEW public.v_finance AS
 SELECT f.id,
    f.account_code,
    f.account_type,
    f.account_name,
    f.description,
    f.example,
    concat(
        CASE
            WHEN ((NULLIF(TRIM(BOTH FROM COALESCE(a.account_name, ''::text)), ''::text) IS NOT NULL) OR (NULLIF(TRIM(BOTH FROM COALESCE(a.currency, ''::text)), ''::text) IS NOT NULL)) THEN concat('(', COALESCE(a.account_name, ''::text), ' | ', COALESCE(a.currency, ''::text), ') | ')
            ELSE ''::text
        END, COALESCE(f.account_type, ''::character varying), ' | ', COALESCE(f.account_name, ''::character varying), ' | ', COALESCE(f.example, ''::text)) AS finance_label
   FROM (public.finance f
     LEFT JOIN public.account a ON (((a.account_id)::text = (f.account_code)::text)));


ALTER VIEW public.v_finance OWNER TO teraxadmin;

--
-- Name: audit_logs id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


--
-- Name: cms_tenant_info id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.cms_tenant_info ALTER COLUMN id SET DEFAULT nextval('public.cms_tenant_info_id_seq'::regclass);


--
-- Name: column_permissions id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.column_permissions ALTER COLUMN id SET DEFAULT nextval('public.column_permissions_id_seq'::regclass);


--
-- Name: exception_rules id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.exception_rules ALTER COLUMN id SET DEFAULT nextval('public.exception_rules_id_seq'::regclass);


--
-- Name: my_product_and_service id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.my_product_and_service ALTER COLUMN id SET DEFAULT nextval('public.my_product_and_service_id_seq'::regclass);


--
-- Name: permission_exceptions id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_exceptions ALTER COLUMN id SET DEFAULT nextval('public.permission_exceptions_id_seq'::regclass);


--
-- Name: permission_levels id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_levels ALTER COLUMN id SET DEFAULT nextval('public.permission_levels_id_seq'::regclass);


--
-- Name: permission_positions id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_positions ALTER COLUMN id SET DEFAULT nextval('public.permission_positions_id_seq'::regclass);


--
-- Name: permission_roles id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_roles ALTER COLUMN id SET DEFAULT nextval('public.permission_roles_id_seq'::regclass);


--
-- Name: push_subscriptions id; Type: DEFAULT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.push_subscriptions ALTER COLUMN id SET DEFAULT nextval('public.push_subscriptions_id_seq'::regclass);


--
-- Name: account account_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (account_id);


--
-- Name: action_rules action_rules_action_id_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.action_rules
    ADD CONSTRAINT action_rules_action_id_key UNIQUE (action_id);


--
-- Name: asset asset_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.asset
    ADD CONSTRAINT asset_pkey PRIMARY KEY (office_asset_id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: cms_tenant_info cms_tenant_info_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.cms_tenant_info
    ADD CONSTRAINT cms_tenant_info_pkey PRIMARY KEY (id);


--
-- Name: cms_tenant_info cms_tenant_info_tenant_domain_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.cms_tenant_info
    ADD CONSTRAINT cms_tenant_info_tenant_domain_key UNIQUE (tenant_domain);


--
-- Name: column_permissions column_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.column_permissions
    ADD CONSTRAINT column_permissions_pkey PRIMARY KEY (id);


--
-- Name: column_permissions column_permissions_table_column_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.column_permissions
    ADD CONSTRAINT column_permissions_table_column_key UNIQUE (table_name, column_name);


--
-- Name: company company_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.company
    ADD CONSTRAINT company_pkey PRIMARY KEY (company_id);


--
-- Name: contact contact_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.contact
    ADD CONSTRAINT contact_pkey PRIMARY KEY (contact_id);


--
-- Name: contract contract_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.contract
    ADD CONSTRAINT contract_pkey PRIMARY KEY (contract_id);


--
-- Name: department department_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_pkey PRIMARY KEY (department_id);


--
-- Name: employee employee_email_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_email_key UNIQUE (email);


--
-- Name: employee employee_email_unique; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_email_unique UNIQUE (email);


--
-- Name: employee employee_email_unique_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_email_unique_key UNIQUE (email);


--
-- Name: employee employee_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_pkey PRIMARY KEY (employee_id);


--
-- Name: employee employee_username_unique_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_username_unique_key UNIQUE (username);


--
-- Name: exception_rules exception_rules_name_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.exception_rules
    ADD CONSTRAINT exception_rules_name_key UNIQUE (name);


--
-- Name: exception_rules exception_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.exception_rules
    ADD CONSTRAINT exception_rules_pkey PRIMARY KEY (id);


--
-- Name: expense expense_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.expense
    ADD CONSTRAINT expense_pkey PRIMARY KEY (expense_id);


--
-- Name: finance finance_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.finance
    ADD CONSTRAINT finance_pkey PRIMARY KEY (id);


--
-- Name: invoice invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT invoice_pkey PRIMARY KEY (invoice_id);


--
-- Name: mtr mtr_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.mtr
    ADD CONSTRAINT mtr_pkey PRIMARY KEY (transaction_id);


--
-- Name: my_company my_company_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.my_company
    ADD CONSTRAINT my_company_pkey PRIMARY KEY (my_company_id);


--
-- Name: my_location my_location_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.my_location
    ADD CONSTRAINT my_location_pkey PRIMARY KEY (my_location_id);


--
-- Name: my_product_and_service my_product_and_service_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.my_product_and_service
    ADD CONSTRAINT my_product_and_service_pkey PRIMARY KEY (id);


--
-- Name: notification notification_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.notification
    ADD CONSTRAINT notification_pkey PRIMARY KEY (id);


--
-- Name: operation_program operation_program_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.operation_program
    ADD CONSTRAINT operation_program_pkey PRIMARY KEY (oper_id);


--
-- Name: oppotunity oppotunity_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.oppotunity
    ADD CONSTRAINT oppotunity_pkey PRIMARY KEY (project_id);


--
-- Name: payment payment_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.payment
    ADD CONSTRAINT payment_pkey PRIMARY KEY (payment_id);


--
-- Name: permission_exceptions permission_exceptions_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_exceptions
    ADD CONSTRAINT permission_exceptions_pkey PRIMARY KEY (id);


--
-- Name: permission_levels permission_levels_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_levels
    ADD CONSTRAINT permission_levels_pkey PRIMARY KEY (id);


--
-- Name: permission_positions permission_positions_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_positions
    ADD CONSTRAINT permission_positions_pkey PRIMARY KEY (id);


--
-- Name: permission_roles permission_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_roles
    ADD CONSTRAINT permission_roles_pkey PRIMARY KEY (id);


--
-- Name: policy_and_program policy_and_program_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.policy_and_program
    ADD CONSTRAINT policy_and_program_pkey PRIMARY KEY (policy_id);


--
-- Name: project project_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_pkey PRIMARY KEY (project_id);


--
-- Name: push_subscriptions push_subscriptions_endpoint_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_endpoint_key UNIQUE (endpoint);


--
-- Name: push_subscriptions push_subscriptions_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.push_subscriptions
    ADD CONSTRAINT push_subscriptions_pkey PRIMARY KEY (id);


--
-- Name: comment request_detail_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT request_detail_pkey PRIMARY KEY (comment_id);


--
-- Name: request request_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.request
    ADD CONSTRAINT request_pkey PRIMARY KEY (request_id);


--
-- Name: request_watches request_watches_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.request_watches
    ADD CONSTRAINT request_watches_pkey PRIMARY KEY (id);


--
-- Name: request_watches request_watches_user_email_request_id_key; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.request_watches
    ADD CONSTRAINT request_watches_user_email_request_id_key UNIQUE (user_employee_id, request_id);


--
-- Name: service service_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.service
    ADD CONSTRAINT service_pkey PRIMARY KEY (service_id);


--
-- Name: system_setup system_setup_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.system_setup
    ADD CONSTRAINT system_setup_pkey PRIMARY KEY (key);


--
-- Name: ticket_comment ticket_comment_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.ticket_comment
    ADD CONSTRAINT ticket_comment_pkey PRIMARY KEY (comment_id);


--
-- Name: ticket ticket_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.ticket
    ADD CONSTRAINT ticket_pkey PRIMARY KEY (ticket_id);


--
-- Name: ticket_type ticket_type_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.ticket_type
    ADD CONSTRAINT ticket_type_pkey PRIMARY KEY (ticket_type_id);


--
-- Name: uploaded_files uploaded_files_pkey; Type: CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.uploaded_files
    ADD CONSTRAINT uploaded_files_pkey PRIMARY KEY (id);


--
-- Name: idx_asset_purchase_date; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_asset_purchase_date ON public.asset USING btree (purchase_date DESC NULLS LAST);


--
-- Name: idx_audit_logs_created_at; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_audit_logs_created_at ON public.audit_logs USING btree (created_at DESC);


--
-- Name: idx_audit_logs_table_record; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_audit_logs_table_record ON public.audit_logs USING btree (table_name, record_id);


--
-- Name: idx_comment_request; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_comment_request ON public.comment USING btree (request);


--
-- Name: idx_contract_owner; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_contract_owner ON public.contract USING btree (contract_owner);


--
-- Name: idx_contract_request; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_contract_request ON public.contract USING btree (request);


--
-- Name: idx_department_company; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_department_company ON public.department USING btree (company_id);


--
-- Name: idx_employee_app_user_enabled; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_employee_app_user_enabled ON public.employee USING btree (app_user_enabled) WHERE (app_user_enabled = true);


--
-- Name: idx_employee_company; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_employee_company ON public.employee USING btree (company_id);


--
-- Name: idx_employee_department; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_employee_department ON public.employee USING btree (department_id);


--
-- Name: idx_employee_lower_direct_manager; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_employee_lower_direct_manager ON public.employee USING btree (lower((direct_manager)::text));


--
-- Name: idx_employee_lower_email; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_employee_lower_email ON public.employee USING btree (lower((email)::text));


--
-- Name: idx_expense_created_date; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_expense_created_date ON public.expense USING btree (created_date DESC NULLS LAST);


--
-- Name: idx_expense_employee; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_expense_employee ON public.expense USING btree (employee);


--
-- Name: idx_expense_request; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_expense_request ON public.expense USING btree (request);


--
-- Name: idx_invoice_request; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_invoice_request ON public.invoice USING btree (request);


--
-- Name: idx_mtr_account; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_mtr_account ON public.mtr USING btree (account);


--
-- Name: idx_mtr_request; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_mtr_request ON public.mtr USING btree (request);


--
-- Name: idx_mtr_transaction_date; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_mtr_transaction_date ON public.mtr USING btree (transaction_date DESC NULLS LAST);


--
-- Name: idx_payment_due_date; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_payment_due_date ON public.payment USING btree (due_date DESC NULLS LAST);


--
-- Name: idx_payment_employee; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_payment_employee ON public.payment USING btree (employee);


--
-- Name: idx_payment_request; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_payment_request ON public.payment USING btree (request);


--
-- Name: idx_request_lower_policy_lead; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_lower_policy_lead ON public.request USING btree (lower(policy_lead));


--
-- Name: idx_request_lower_requester; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_lower_requester ON public.request USING btree (lower(requester));


--
-- Name: idx_request_lower_sr_creater; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_lower_sr_creater ON public.request USING btree (lower(sr_creater));


--
-- Name: idx_request_lower_tier_1_approval; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_lower_tier_1_approval ON public.request USING btree (lower(tier_1_approval));


--
-- Name: idx_request_lower_tier_2_approval; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_lower_tier_2_approval ON public.request USING btree (lower(tier_2_approval));


--
-- Name: idx_request_lower_tier_3_approval; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_lower_tier_3_approval ON public.request USING btree (lower(tier_3_approval));


--
-- Name: idx_request_policy_lead; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_policy_lead ON public.request USING btree (policy_lead);


--
-- Name: idx_request_requester; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_requester ON public.request USING btree (requester);


--
-- Name: idx_request_sr_creater; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_sr_creater ON public.request USING btree (sr_creater);


--
-- Name: idx_request_sr_owner; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_sr_owner ON public.request USING gin (sr_owner);


--
-- Name: idx_request_sr_submitted_date; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_sr_submitted_date ON public.request USING btree (sr_submitted_date DESC NULLS LAST);


--
-- Name: idx_request_tier_1_approval; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_tier_1_approval ON public.request USING btree (tier_1_approval);


--
-- Name: idx_request_tier_2_approval; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_tier_2_approval ON public.request USING btree (tier_2_approval);


--
-- Name: idx_request_tier_3_approval; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_tier_3_approval ON public.request USING btree (tier_3_approval);


--
-- Name: idx_request_type; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_type ON public.request USING btree (request_type);


--
-- Name: idx_request_watches_request_id; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_request_watches_request_id ON public.request_watches USING btree (request_id);


--
-- Name: idx_service_end_date; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_service_end_date ON public.service USING btree (end_date DESC NULLS LAST);


--
-- Name: idx_uploaded_files_record; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_uploaded_files_record ON public.uploaded_files USING btree (table_name, record_id);


--
-- Name: idx_uploaded_files_uploader; Type: INDEX; Schema: public; Owner: teraxadmin
--

CREATE INDEX idx_uploaded_files_uploader ON public.uploaded_files USING btree (uploaded_by, uploaded_at DESC);


--
-- Name: account trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.account FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: asset trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.asset FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: column_permissions trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.column_permissions FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: company trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.company FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: contact trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.contact FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: contract trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.contract FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: customize trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.customize FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: department trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.department FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: employee trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.employee FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: expense trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.expense FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: invoice trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.invoice FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: mtr trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.mtr FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: my_company trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.my_company FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: my_location trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.my_location FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: my_product_and_service trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.my_product_and_service FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: operation_program trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.operation_program FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: oppotunity trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.oppotunity FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: payment trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.payment FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: permission_exceptions trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.permission_exceptions FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: permission_levels trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.permission_levels FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: permission_positions trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.permission_positions FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: permission_roles trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.permission_roles FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: policy_and_program trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.policy_and_program FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: project trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.project FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: request trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.request FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: service trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.service FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: ticket trg_audit_log; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_audit_log BEFORE INSERT OR DELETE OR UPDATE ON public.ticket FOR EACH ROW EXECUTE FUNCTION public.audit_log_trigger();


--
-- Name: account trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.account FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: action_rules trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.action_rules FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: asset trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.asset FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: audit_logs trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.audit_logs FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: cms_tenant_info trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.cms_tenant_info FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: column_permissions trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.column_permissions FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: comment trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.comment FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: company trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.company FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: contact trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.contact FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: contract trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.contract FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: customize trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.customize FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: department trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.department FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: employee trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.employee FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: exception_rules trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.exception_rules FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: expense trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.expense FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: finance trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.finance FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: invoice trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.invoice FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: mtr trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.mtr FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: my_company trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.my_company FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: my_location trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.my_location FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: my_product_and_service trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.my_product_and_service FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: notification trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.notification FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: operation_program trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.operation_program FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: oppotunity trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.oppotunity FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: payment trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.payment FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: permission_exceptions trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.permission_exceptions FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: permission_levels trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.permission_levels FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: permission_positions trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.permission_positions FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: permission_roles trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.permission_roles FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: policy_and_program trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.policy_and_program FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: project trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.project FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: request trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.request FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: request_watches trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.request_watches FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: service trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.service FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: system_setup trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.system_setup FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: ticket trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.ticket FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: ticket_comment trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.ticket_comment FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: ticket_type trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.ticket_type FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: uploaded_files trg_cascade_soft_delete; Type: TRIGGER; Schema: public; Owner: teraxadmin
--

CREATE TRIGGER trg_cascade_soft_delete AFTER UPDATE ON public.uploaded_files FOR EACH ROW EXECUTE FUNCTION public.cascade_soft_delete_trigger();


--
-- Name: contact contact_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.contact
    ADD CONSTRAINT contact_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(company_id);


--
-- Name: department department_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.my_company(my_company_id);


--
-- Name: employee employee_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.my_company(my_company_id);


--
-- Name: employee employee_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.department(department_id);


--
-- Name: employee employee_direct_manager_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_direct_manager_fkey FOREIGN KEY (direct_manager) REFERENCES public.employee(employee_id) ON DELETE SET NULL;


--
-- Name: permission_exceptions permission_exceptions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_exceptions
    ADD CONSTRAINT permission_exceptions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.column_permissions(id) ON DELETE CASCADE;


--
-- Name: permission_levels permission_levels_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_levels
    ADD CONSTRAINT permission_levels_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.column_permissions(id) ON DELETE CASCADE;


--
-- Name: permission_positions permission_positions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_positions
    ADD CONSTRAINT permission_positions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.column_permissions(id) ON DELETE CASCADE;


--
-- Name: permission_roles permission_roles_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: teraxadmin
--

ALTER TABLE ONLY public.permission_roles
    ADD CONSTRAINT permission_roles_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.column_permissions(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict vXvN0OHSRZ0ZPFWT3ybNjk5CWgdlaucHIhW3eaZggdCCCP8OcGJsWeDOdDUvd8b

