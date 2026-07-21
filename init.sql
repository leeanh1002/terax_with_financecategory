--
-- PostgreSQL database dump
--

\restrict vs8VnUh7qYJlPLePYoJW4YLJK2RzEcEMphth9PWJdalHdaXMqvLk74I086x0djz

-- Dumped from database version 18.3 (Debian 18.3-1.pgdg13+1)
-- Dumped by pg_dump version 18.3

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


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account; Type: TABLE; Schema: public; Owner: crc_user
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
    exchange_rate numeric,
    transaction_managed_by text,
    finance_control text,
    company_entity text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.account OWNER TO crc_user;

--
-- Name: action_rules; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.action_rules (
    id integer NOT NULL,
    action_id text,
    table_name text,
    levels text,
    positions text,
    roles text,
    exceptions text,
    description text
);


ALTER TABLE public.action_rules OWNER TO crc_user;

--
-- Name: action_rules_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.action_rules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.action_rules_id_seq OWNER TO crc_user;

--
-- Name: action_rules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.action_rules_id_seq OWNED BY public.action_rules.id;


--
-- Name: asset; Type: TABLE; Schema: public; Owner: crc_user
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
    value_in_base_currency numeric,
    current_owner text,
    location text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.asset OWNER TO crc_user;

--
-- Name: column_permissions; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.column_permissions (
    id integer NOT NULL,
    table_name text NOT NULL,
    column_name text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text,
    levels text,
    positions text,
    roles text,
    exceptions text
);


ALTER TABLE public.column_permissions OWNER TO crc_user;

--
-- Name: column_permissions_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.column_permissions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.column_permissions_id_seq OWNER TO crc_user;

--
-- Name: column_permissions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.column_permissions_id_seq OWNED BY public.column_permissions.id;


--
-- Name: comment; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.comment (
    comment_id character varying(255) CONSTRAINT request_detail_request_detail_id_not_null NOT NULL,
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
    logs jsonb
);


ALTER TABLE public.comment OWNER TO crc_user;

--
-- Name: company; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.company OWNER TO crc_user;

--
-- Name: contact; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.contact OWNER TO crc_user;

--
-- Name: contract; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.contract OWNER TO crc_user;

--
-- Name: customize; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.customize OWNER TO crc_user;

--
-- Name: customize_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.customize_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.customize_id_seq OWNER TO crc_user;

--
-- Name: customize_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.customize_id_seq OWNED BY public.customize.id;


--
-- Name: department; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.department OWNER TO crc_user;

--
-- Name: employee; Type: TABLE; Schema: public; Owner: crc_user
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
    email character varying NOT NULL,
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
    independent_id character varying,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.employee OWNER TO crc_user;

--
-- Name: exception_rules; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.exception_rules (
    id integer NOT NULL,
    name text,
    table_name text,
    levels text,
    positions text,
    roles text,
    exceptions text
);


ALTER TABLE public.exception_rules OWNER TO crc_user;

--
-- Name: exception_rules_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.exception_rules_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.exception_rules_id_seq OWNER TO crc_user;

--
-- Name: exception_rules_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.exception_rules_id_seq OWNED BY public.exception_rules.id;


--
-- Name: expense; Type: TABLE; Schema: public; Owner: crc_user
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
    exchange_rate numeric,
    expense_type character varying(100),
    cost_type character varying(100),
    created_date date,
    created_by character varying(50),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.expense OWNER TO crc_user;

--
-- Name: invoice; Type: TABLE; Schema: public; Owner: crc_user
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
    exchange_rate numeric,
    attached_file text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.invoice OWNER TO crc_user;

--
-- Name: mtr; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.mtr (
    transaction_id character varying(50) NOT NULL,
    account text,
    transaction_date date,
    transaction_type character varying(100),
    description text,
    amount numeric,
    exchange_rate numeric,
    note text,
    status character varying(100),
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text,
    request text
);


ALTER TABLE public.mtr OWNER TO crc_user;

--
-- Name: my_company; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.my_company OWNER TO crc_user;

--
-- Name: my_product_and_service; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.my_product_and_service OWNER TO crc_user;

--
-- Name: my_product_and_service_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.my_product_and_service_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.my_product_and_service_id_seq OWNER TO crc_user;

--
-- Name: my_product_and_service_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.my_product_and_service_id_seq OWNED BY public.my_product_and_service.id;


--
-- Name: operation_program; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.operation_program OWNER TO crc_user;

--
-- Name: oppotunity; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.oppotunity (
    project_id character varying(50) NOT NULL,
    project_name text,
    enduser integer,
    estimated_revenue numeric,
    currency text,
    exchange_rate numeric,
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
    log text
);


ALTER TABLE public.oppotunity OWNER TO crc_user;

--
-- Name: payment; Type: TABLE; Schema: public; Owner: crc_user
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
    exchange_rate numeric,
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
    log text
);


ALTER TABLE public.payment OWNER TO crc_user;

--
-- Name: permission_exceptions; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.permission_exceptions (
    id integer NOT NULL,
    permission_id integer,
    email text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.permission_exceptions OWNER TO crc_user;

--
-- Name: permission_exceptions_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.permission_exceptions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permission_exceptions_id_seq OWNER TO crc_user;

--
-- Name: permission_exceptions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.permission_exceptions_id_seq OWNED BY public.permission_exceptions.id;


--
-- Name: permission_levels; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.permission_levels (
    id integer NOT NULL,
    permission_id integer,
    level text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.permission_levels OWNER TO crc_user;

--
-- Name: permission_levels_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.permission_levels_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permission_levels_id_seq OWNER TO crc_user;

--
-- Name: permission_levels_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.permission_levels_id_seq OWNED BY public.permission_levels.id;


--
-- Name: permission_positions; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.permission_positions (
    id integer NOT NULL,
    permission_id integer,
    "position" text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.permission_positions OWNER TO crc_user;

--
-- Name: permission_positions_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.permission_positions_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permission_positions_id_seq OWNER TO crc_user;

--
-- Name: permission_positions_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.permission_positions_id_seq OWNED BY public.permission_positions.id;


--
-- Name: permission_roles; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.permission_roles (
    id integer NOT NULL,
    permission_id integer,
    role text NOT NULL,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.permission_roles OWNER TO crc_user;

--
-- Name: permission_roles_id_seq; Type: SEQUENCE; Schema: public; Owner: crc_user
--

CREATE SEQUENCE public.permission_roles_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.permission_roles_id_seq OWNER TO crc_user;

--
-- Name: permission_roles_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: crc_user
--

ALTER SEQUENCE public.permission_roles_id_seq OWNED BY public.permission_roles.id;


--
-- Name: policy_and_program; Type: TABLE; Schema: public; Owner: crc_user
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
    log text
);


ALTER TABLE public.policy_and_program OWNER TO crc_user;

--
-- Name: project; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.project (
    project_id character varying(50) NOT NULL,
    fy_recognized integer,
    note text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.project OWNER TO crc_user;

--
-- Name: request; Type: TABLE; Schema: public; Owner: crc_user
--

CREATE TABLE public.request (
    request_id character varying(50) NOT NULL,
    request_type character varying(100),
    sr_creater text,
    requester text,
    description text,
    tier_1_approval text,
    tier_1_status character varying(100),
    tier_1_update_date date,
    tier_2_approval text,
    tier_2_status character varying(100),
    tier_2_update_date date,
    tier_3_approval text,
    tier_3_status character varying(100),
    tier_3_update_date date,
    sr_start_date date,
    policy_lead text,
    sr_owner text,
    sr_status character varying(100),
    sr_created_date date,
    sr_close_date date,
    process_status character varying(100),
    process_start_date date,
    process_end_date date,
    approval_level text,
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.request OWNER TO crc_user;

--
-- Name: service; Type: TABLE; Schema: public; Owner: crc_user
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
    my_company character varying(50),
    created_by character varying(50),
    created_date timestamp without time zone DEFAULT now(),
    updated_by character varying(50),
    updated_date timestamp without time zone,
    log text
);


ALTER TABLE public.service OWNER TO crc_user;

--
-- Name: action_rules id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.action_rules ALTER COLUMN id SET DEFAULT nextval('public.action_rules_id_seq'::regclass);


--
-- Name: column_permissions id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.column_permissions ALTER COLUMN id SET DEFAULT nextval('public.column_permissions_id_seq'::regclass);


--
-- Name: customize id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.customize ALTER COLUMN id SET DEFAULT nextval('public.customize_id_seq'::regclass);


--
-- Name: exception_rules id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.exception_rules ALTER COLUMN id SET DEFAULT nextval('public.exception_rules_id_seq'::regclass);


--
-- Name: my_product_and_service id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.my_product_and_service ALTER COLUMN id SET DEFAULT nextval('public.my_product_and_service_id_seq'::regclass);


--
-- Name: permission_exceptions id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_exceptions ALTER COLUMN id SET DEFAULT nextval('public.permission_exceptions_id_seq'::regclass);


--
-- Name: permission_levels id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_levels ALTER COLUMN id SET DEFAULT nextval('public.permission_levels_id_seq'::regclass);


--
-- Name: permission_positions id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_positions ALTER COLUMN id SET DEFAULT nextval('public.permission_positions_id_seq'::regclass);


--
-- Name: permission_roles id; Type: DEFAULT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_roles ALTER COLUMN id SET DEFAULT nextval('public.permission_roles_id_seq'::regclass);


--
-- Data for Name: account; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.account (account_id, account_name, type, currency, account_infor, account_status, account_number, bank_name, exchange_rate, transaction_managed_by, finance_control, company_entity, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: action_rules; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.action_rules (id, action_id, table_name, levels, positions, roles, exceptions, description) FROM stdin;
37	change_sr_owner	request	\N	\N	[POLICY LEAD]		Update SR Owner of this request
\.


--
-- Data for Name: asset; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.asset (office_asset_id, asset_name, request, identity_number, type, qty, status, purchase_date, purchase_cost, currency, exchange_rate, current_owner, location, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: column_permissions; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.column_permissions (id, table_name, column_name, created_by, created_date, updated_by, updated_date, log, levels, positions, roles, exceptions) FROM stdin;
2	employee	independent_id	\N	2026-03-12 14:59:08.919688	\N	\N	\N	\N	\N	\N	\N
\.


--
-- Data for Name: comment; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.comment (comment_id, request, comment, file, link, comment_by, comment_date, reply_to, tag, created_date, created_by, updated_date, updated_by, logs) FROM stdin;
1d1acc77-9701-4f0b-8d52-89f2087f03eb	4cfb456e-73d8-4004-9876-622321d7dc85	test			\N	2026-05-30 09:30:47.061714	\N		2026-05-30 09:30:47.061714	admin@cp-invest.net	2026-05-30 09:30:47.061714	admin@cp-invest.net	\N
215af594-b21a-4752-808f-f3b63d1dd790	4cfb456e-73d8-4004-9876-622321d7dc85	test			\N	2026-05-30 09:31:22.780777	\N	neo.duong@mps-asia.com	2026-05-30 09:31:22.780777	admin@cp-invest.net	2026-05-30 09:31:22.780777	admin@cp-invest.net	\N
\.


--
-- Data for Name: company; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.company (company_id, company_shortname, company_fullname, type, logo, website, address, country, city, created_by, created_date, updated_by, updated_date, log) FROM stdin;
dc20d39d-2cdb-4af4-afdd-a09bc7261a01	MM-ALS	ALLIANCE STARS CO., LTD(IT)	Partner	\N	www.alliancestars.biz	No, 379/383, Bo Aung Kyaw Road, Kyauktada Township, Yangon, Myanmar.\n	Myanmar	Yangon	loananh.nguyen@cp-invest.net	2026-03-16 15:58:55.304	loananh.nguyen@cp-invest.net	2026-03-16 15:58:55.304	[2026-03-16T08:58:55.304Z] Created by loananh.nguyen@cp-invest.net\n
\.


--
-- Data for Name: contact; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.contact (contact_id, name, title, email, mobile_no, gen, birthday, company_id, created_by, created_date, updated_by, updated_date, log) FROM stdin;
1c0677ef-d3a6-4be3-8ad6-e98c076aef24	Ko Aye Min OO	Ko Aye Min OO	ayeaminnoo@alliancestar.com	+95 5026988	Male	2021-06-09	dc20d39d-2cdb-4af4-afdd-a09bc7261a01	loananh.nguyen@cp-invest.net	2026-03-16 16:12:37.839	loananh.nguyen@cp-invest.net	2026-03-16 16:12:37.839	[2026-03-16T09:12:37.839Z] Created by loananh.nguyen@cp-invest.net\n
\.


--
-- Data for Name: contract; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.contract (contract_id, request, my_company, contract_owner, type, contractor, project, contractspood_no, contract_name_or_description, contract_signed_date, value_before_vat, vat_value, currency, exchance_rate, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: customize; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.customize (id, setting_name, font_family, font_size, text_color, bg_color, menu_icons, created_by, created_date, updated_by, updated_date, log) FROM stdin;
1	default	'Playfair Display', sans-serif	15px	#f2e2bf	#0f1117	{"policy": "📋", "company": "🤝", "contact": "📇", "employee": "👤", "department": "🏛️", "my_company": "🏢", "permissions": "🔐"}	\N	2026-03-12 14:59:08.919688	\N	\N	\N
\.


--
-- Data for Name: department; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.department (department_id, department_name, manager_email, company_id, created_by, created_date, updated_by, updated_date, log) FROM stdin;
b3c23bf8-2909-4cf4-abbe-52725a74afe3	BOARD OF DIRECTOR	\N	1113	loananh.nguyen@cp-invest.net	2026-03-15 10:44:40.438	loananh.nguyen@cp-invest.net	2026-03-15 10:44:40.438	[2026-03-15T03:44:40.438Z] Created by loananh.nguyen@cp-invest.net\n
5428c17d-3bff-46f5-acb4-6c7dec735b22	TECHNICAL	\N	1113	loananh.nguyen@cp-invest.net	2026-03-15 11:47:02.603	loananh.nguyen@cp-invest.net	2026-03-15 11:47:02.603	[2026-03-15T04:47:02.603Z] Created by loananh.nguyen@cp-invest.net\n
202d5381-9202-4fcb-aaa3-0d7e4f48813f	OPERATION	\N	1113	loananh.nguyen@cp-invest.net	2026-03-15 11:53:20.266	loananh.nguyen@cp-invest.net	2026-03-15 11:53:20.266	[2026-03-15T04:53:20.266Z] Created by loananh.nguyen@cp-invest.net\n
5f4c5d96-fd5d-4f0f-ac7b-173cafe83cd7	FINANCE	\N	1113	loananh.nguyen@cp-invest.net	2026-03-15 11:56:40.976	loananh.nguyen@cp-invest.net	2026-03-15 11:56:40.976	[2026-03-15T04:56:40.976Z] Created by loananh.nguyen@cp-invest.net\n
51d8a065-9ff6-4326-bccd-7a48ee113192	SALES AND MARKETING	\N	1113	loananh.nguyen@cp-invest.net	2026-03-15 12:11:59.478	loananh.nguyen@cp-invest.net	2026-03-15 12:11:59.478	[2026-03-15T05:11:59.478Z] Created by loananh.nguyen@cp-invest.net\n
22bf595b-e07b-4eba-b392-db98dc22af53	BOARD OF DIRECTOR	\N	7032cc61	loananh.nguyen@cp-invest.net	2026-03-15 12:13:18.547	loananh.nguyen@cp-invest.net	2026-03-15 12:13:18.547	[2026-03-15T05:13:18.547Z] Created by loananh.nguyen@cp-invest.net\n
857219b7-580b-426f-8383-a42896b47265	TECHNICAL	\N	7032cc61	loananh.nguyen@cp-invest.net	2026-03-15 12:41:06.211	loananh.nguyen@cp-invest.net	2026-03-15 12:42:50.416	[2026-03-15T05:41:06.211Z] Created by loananh.nguyen@cp-invest.net\n\n[2026-03-15T05:42:42.805Z] loananh.nguyen@cp-invest.net updated: company_id changed to "3c7ea08e"\n[2026-03-15T05:42:50.416Z] loananh.nguyen@cp-invest.net updated: company_id changed to "7032cc61"
6fcc65b4-f04d-42b0-b5ba-2ae5743892fe	OPERATION	\N	7032cc61	loananh.nguyen@cp-invest.net	2026-03-15 12:51:24.667	loananh.nguyen@cp-invest.net	2026-03-15 12:51:40.923	[2026-03-15T05:51:24.667Z] Created by loananh.nguyen@cp-invest.net\n\n[2026-03-15T05:51:36.615Z] loananh.nguyen@cp-invest.net updated: company_id changed to "7032cc62"\n[2026-03-15T05:51:40.923Z] loananh.nguyen@cp-invest.net updated: company_id changed to "7032cc61"
282bf48b-aae9-41b4-9928-9e5ca98eeca0	OPERATION	\N	1114	loananh.nguyen@cp-invest.net	2026-03-15 15:24:34.968	loananh.nguyen@cp-invest.net	2026-03-15 15:24:34.968	[2026-03-15T08:24:34.968Z] Created by loananh.nguyen@cp-invest.net\n
12e8101c-1e87-42c7-8399-8aaf2e8ea587	TECHNICAL	\N	1114	loananh.nguyen@cp-invest.net	2026-03-15 15:24:48.23	loananh.nguyen@cp-invest.net	2026-03-15 15:24:48.23	[2026-03-15T08:24:48.230Z] Created by loananh.nguyen@cp-invest.net\n
3aed34a5-8d2f-4a99-9438-66509d877892	BOARD OF DIRECTOR	\N	1114	loananh.nguyen@cp-invest.net	2026-03-15 15:24:57.028	loananh.nguyen@cp-invest.net	2026-03-15 15:24:57.028	[2026-03-15T08:24:57.028Z] Created by loananh.nguyen@cp-invest.net\n
80de196a-1fbc-43f0-add8-3abde4708359	SALES AND MARKETING	\N	1114	loananh.nguyen@cp-invest.net	2026-03-15 15:25:06.074	loananh.nguyen@cp-invest.net	2026-03-15 15:25:06.074	[2026-03-15T08:25:06.074Z] Created by loananh.nguyen@cp-invest.net\n
04ce1f79-d303-47d6-ac08-e8e545ce3ed5	FINANCE	\N	7032cc61	loananh.nguyen@cp-invest.net	2026-03-15 15:25:26.195	loananh.nguyen@cp-invest.net	2026-03-15 15:25:26.195	[2026-03-15T08:25:26.195Z] Created by loananh.nguyen@cp-invest.net\n
052ffc00-a76c-452d-a052-23ab3be6e5d0	SALES AND MARKETING	\N	7032cc61	loananh.nguyen@cp-invest.net	2026-03-15 15:25:32.323	loananh.nguyen@cp-invest.net	2026-03-15 15:25:32.323	[2026-03-15T08:25:32.323Z] Created by loananh.nguyen@cp-invest.net\n
8f0f47ae-961d-4bc0-acee-0208c80ff3df	BOARD OF DIRECTOR	\N	7032cc62	loananh.nguyen@cp-invest.net	2026-03-15 15:25:52.243	loananh.nguyen@cp-invest.net	2026-03-15 15:25:52.243	[2026-03-15T08:25:52.243Z] Created by loananh.nguyen@cp-invest.net\n
85db54b2-7a12-46d4-9588-ed648c83cc73	OPERATION	\N	7032cc62	loananh.nguyen@cp-invest.net	2026-03-15 15:26:00.487	loananh.nguyen@cp-invest.net	2026-03-15 15:26:00.487	[2026-03-15T08:26:00.487Z] Created by loananh.nguyen@cp-invest.net\n
fea72144-f4d3-47be-be8f-98f634836668	FINANCE	\N	7032cc62	loananh.nguyen@cp-invest.net	2026-03-15 15:26:24.449	loananh.nguyen@cp-invest.net	2026-03-15 15:26:24.449	[2026-03-15T08:26:24.449Z] Created by loananh.nguyen@cp-invest.net\n
e1742f7c-02f6-4719-85e3-a4362f02784e	SALES AND MARKETING	\N	7032cc62	loananh.nguyen@cp-invest.net	2026-03-15 15:26:33.238	loananh.nguyen@cp-invest.net	2026-03-15 15:26:33.238	[2026-03-15T08:26:33.238Z] Created by loananh.nguyen@cp-invest.net\n
\.


--
-- Data for Name: employee; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.employee (full_name, picture, gen, "position", employee_level, company_id, department_id, status, direct_manager, role, location_base, email, phone, address, emergency_contact_name, emergency_contact_phone, social_insurance_code, pit_code, start_date, end_date, bank_account, bank_name, bank_city, sow, avatar, independent_id, created_by, created_date, updated_by, updated_date, log) FROM stdin;
APPSHEET ADMIN 1	\N	Male	Business Practice	Top-Level	\N	\N	Active	\N	\N	Hanoi	operation@mps-asia.com	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	$2b$10$FiG7mR6YhVkavmCo8Bv3RuvhBMcITSlKMrKZZFLnyqIofyyw5gksm	leeanh1002@gmail.com	2026-03-17 14:34:14.928	leeanh1002@gmail.com	2026-03-17 14:34:14.928	\N
LINH DUONG	\N	Female	Legal Representative	\N	\N	\N	Active	\N	\N	Hanoi	linh.thuy@mps-asia.com	0904635660	Lê Thanh Nghị, Hà Nội	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:09.95	leeanh1002@gmail.com	2026-03-17 14:34:09.95	\N
LÊ MINH DƯƠNG	\N	Male	Legal Representative	\N	\N	\N	Active	\N	\N	Singapore	duong.le@mps-asia.com	6594577268	Singapore	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:09.961	leeanh1002@gmail.com	2026-03-17 14:34:09.961	\N
PHẠM TIẾN THÀNH	\N	Male	Sale Executive	\N	\N	\N	Inactive	\N	\N	Hanoi	thanh.pham@mps-asia.com	079 492 9588	Phường Minh Xuân, TP. Tuyên Quang, Tuyên Quang	\N	\N	\N	8442913850	\N	\N	0021002208141	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:10.984	leeanh1002@gmail.com	2026-03-17 14:34:10.984	\N
PHÁ THỊ BÌNH	\N	Female	Operation Admin	\N	\N	\N	Inactive	\N	\N	HCMC	binh.pha@mps-asia.com	0907693631	Chiềng Sinh, Sơn La, Việt Nam	\N	\N	7411129028	8060592764	\N	\N	0281000212616	Vietcombank	Binh Duong	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.386	leeanh1002@gmail.com	2026-03-17 14:34:11.386	\N
TRỊNH THU GIANG	\N	Female	Intern Sales	\N	\N	\N	Inactive	\N	\N	Hanoi	thugiangtrinh73@gmail.com	0372835119	Thị trấn Trại Cau, Huyện Đồng Hỷ, Tỉnh Thái Nguyên	\N	\N	\N	8604007644	\N	\N	0301000409125	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.332	leeanh1002@gmail.com	2026-03-17 14:34:11.332	\N
LÊ THỊ HÀ	\N	Female	Admin	\N	\N	\N	Inactive	\N	\N	Hanoi	ha.le@mps-asia.com	0934519925	Hoằng Trạch, Hoằng Hoá, Thanh Hoá, Việt Nam	Lê Đức Hiền - Hoằng Trạch, Hoằng Hoá, Thanh Hoá	0763056145	3822225618	8510818372	\N	\N	0021000428248	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.375	leeanh1002@gmail.com	2026-03-17 14:34:11.375	\N
LÊ VĂN KHÔI	\\x454d504c4f5945455f496d616765732f6b686f692e6c65406d70732d617369612e636f6d2e504943545552452e3131313631322e6a7067	Male	Sales Director	Tier 3 	\N	\N	Active	\N	\N	Hanoi	khoi.le@mps-asia.com	+84 936196369	Tân Triều, Thanh Trì, Hà Nội, Việt Nam	Lê Văn Oánh	+84 942701146	0107066274	8026555649	\N	\N	0011001475648	Vietcombank	Hà Nội	Developing strategic sales plans, building key customer relationships for Hanoi region	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:10.253	leeanh1002@gmail.com	2026-03-17 14:34:10.253	\N
NGÔ VINH QUANG	\N	Male	Sale Director	\N	\N	\N	Inactive	\N	\N	HCMC	quang.ngo@mps-asia.com	0902717597	212, 12 Đ. Nguyễn Văn Nguyễn, Tân Định, Quận 1, Thành phố Hồ Chí Minh, Việt Nam	Vợ	0902717597	0116194320	0307451796	\N	\N	0071001055826	Vietcombank	HCM	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:10.268	leeanh1002@gmail.com	2026-03-17 14:34:10.268	\N
VŨ HUỲNH THI	\N	Male	Sale Manager	\N	\N	\N	Inactive	\N	\N	Hanoi	thi.vu@mps-asia.com	0799136192	Số 5, Ngõ 3 Đặng Văn Ngữ, P. Phương Liên, Q. Đống Đa, TP. Hà Nội	Phạm Thị Minh Yến - Số 69B Thụy Khuê, Tây Hồ, Hà Nội	0918775668	7915102331	8105344161	\N	\N	0011004332335	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:10.549	leeanh1002@gmail.com	2026-03-17 14:34:10.549	\N
TỐNG THU HƯƠNG	\\x454d504c4f5945455f496d616765732f68756f6e672e746f6e67406d70732d617369612e636f6d2e504943545552452e3032353732342e6a7067	Female	Sales Admin	\N	\N	\N	Inactive	\N	\N	Hanoi	huong.tong@mps-asia.com	+84 934600808	Tòa R1, Gold Mark City, Số 136 Hồ Tùng Mậu, P. Cầu Diễn, Q. Nam Từ Liêm, Hà Nội	Đỗ Đức Việt - Phòng 3511, Tòa R1, Gold Mark City, Số 136 Hồ Tùng Mậu, P. Cầu Diễn, Q. Nam Từ Liêm, Hà Nội	+84 936098568	0113116519	8317934268	\N	\N	0451000260648	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:10.566	leeanh1002@gmail.com	2026-03-17 14:34:10.566	\N
NGUYỄN HƯƠNG GIANG (Irene)	\\x454d504c4f5945455f496d616765732f6769616e672e6e677579656e406d70732d617369612e636f6d2e504943545552452e3039323632362e706e67	Female	Sales Admin	Tier 1	\N	\N	Active	\N	\N	Hanoi	giang.nguyen@mps-asia.com	+84 356596089	Tòa CT1 Ecogreen City, Số 286 Nguyễn Xiển, Tân Triều, Hoàng Mai, Hà Nội	Nguyễn Thùy Dương - P32-11a CT1 Ecogreen City, Số 286 Nguyễn Xiển, Tân Triều, Hoàng Mai, Hà Nội	+84 367525322	2521510023	8506513635	\N	\N	0021000459191	Vietcombank	Hà Nội	Responsible for Sales administration in Vietnam, including preparing quotations, contracts, tender, update sales data in the company's system	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:10.577	leeanh1002@gmail.com	2026-03-17 14:34:10.577	\N
ĐẶNG VÂN ANH	\\x454d504c4f5945455f496d616765732f76616e616e682e64616e67406d70732d617369612e636f6d2e504943545552452e3034353434312e706e67	Female	Sales Admin	Tier 1	\N	\N	Active	\N	\N	Hanoi	vananh.dang@mps-asia.com	+84 946695205	Số nhà 11, Ngách 379/24 Đội Cấn, Phường Liễu Gia, Quận Ba Đình, TP. Hà Nội	Nguyễn Thị Xuân Mai - số 11, ngách 379/24 Đội Cấn, Liễu Giai, Ba Đình, Hà Nội	+84 912521516	0131449342	8577067497	\N	\N	1017552999	Vietcombank	Hà Nội	Handle Sales administration for Non-Vietnam, including preparing quotations, contracts, update sales data in the company's system	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:10.929	leeanh1002@gmail.com	2026-03-17 14:34:10.929	\N
HOÀNG THỊ TÂN	\\x454d504c4f5945455f496d616765732f61646d696e5f68636d406d70732d617369612e636f6d2e504943545552452e3039323630332e706e67	Female	Operation Admin	Tier 1	\N	\N	Active	\N	\N	HCMC	admin_hcm@mps-asia.com	0914171040	202, 41/1 Trần Thị Hè, Khu Phố 4, Quận 12, Thành phố Hồ Chí Minh, Việt Nam	Nguyen Ngọc Toàn - Xã Quỳnh Đôi, Huyện Quỳnh Lưu, Tỉnh Nghệ An	+84 942777345	4025555729	8326234625	\N	\N	1015152132	VIetcombank	HCM	Perform administrative tasks, organize internal company events, and support customs clearance and documentation processes for for HCM Office 	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.396	leeanh1002@gmail.com	2026-03-17 14:34:11.396	\N
ĐOÀN THỊ THỦY	\\x454d504c4f5945455f496d616765732f746875792e646f616e406d70732d617369612e636f6d2e504943545552452e3038333730322e706e67	Female	HR Executive	Tier 1	\N	\N	Active	\N	\N	Hanoi	thuy.doan@mps-asia.com	+84 986435227	Tòa A2, Chung cư Sky Central, ngõ 176 Định Công, P. Định Công, Q. Hoàng Mai, TP. Hà Nội	Tô Thị Tươi - Thôn Nam, Xã Tây Giang, Huyện Tiền Hải, Tỉnh Thái Bình	+84 375207823	3422513279	8496274054	\N	\N	1012881305	Vietcombank	Hà Nội	Handle recruitment, social insurance, tax registration, and employee records management\nCollaborate with department heads to establish KPIs and manage internal company activities.	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.707	leeanh1002@gmail.com	2026-03-17 14:34:11.707	\N
PHẠM THỊ LAN ANH	\\x454d504c4f5945455f496d616765732f6c616e616e682e7068616d406d70732d617369612e636f6d2e504943545552452e3039323633372e706e67	Female	Sales Admin	Tier 1	\N	\N	Active	\N	\N	Hanoi	lananh.pham@mps-asia.com	+84 963659434	Ngõ 75 Giải Phóng, Phường Đồng Tâm, Quận Hai Bà Trưng, Hà Nội	Nguyễn Thị Nhu - Lạc Hồng, Văn Lâm, Hưng Yên	+84 378626623	3320198800	8483022116	\N	\N	1018326989	Vietcombank	Hà Nội	Responsible for Sales administration in Vietnam, and part of Non-VietNam\nManaging Payment collections	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.976	leeanh1002@gmail.com	2026-03-17 14:34:11.976	\N
LƯU THỊ THANH HUYỀN	\\x454d504c4f5945455f496d616765732f687579656e2e6c7575406d70732d617369612e636f6d2e504943545552452e3037333132382e6a7067	Female	Chief Accountant	Tier 3	\N	\N	Active	\N	\N	HCMC	huyen.luu@mps-asia.com	+84 985348363	Chung cư Imperia An Phú, P.An Phú, TP.Thủ Đức, TP.HCM	Lê Quang Đức	+84 983429668	2205001884	8031717715	\N	\N	0021001936666	Vietcombank	Hà Nội	Handle Company's accounting system to ensure accurate recording and compliance with accounting regulations\nPrepare and submit financial reports as required, manage the budget, and provide short-term financial planning and decision-making	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.987	leeanh1002@gmail.com	2026-03-17 14:34:11.987	\N
HÀ TÚ ANH	\\x454d504c4f5945455f496d616765732f7475616e682e6861406d70732d617369612e636f6d2e504943545552452e3038333333372e706e67	Female	Accountant	Tier 1	\N	\N	Active	\N	\N	Hanoi	tuanh.ha@mps-asia.com	+84 944103355	P1405, CT13, Khu đô thị mới Tứ Hiệp, Tứ Hiệp, Thanh Trì, Hà Nội	Hà Thanh Hương - Tổ 12, Phường Lê Hồng Phong, TP. Thái Bình	+84 984272373	0116352767	8477236649	\N	\N	0011004083652	Vietcombank	Hà Nội	Reconciling invoices, preparing and filing tax reports, handle banking transactions\nMaintain accurate records of cash flow, manage accounts receivable/payable,\nRegularly compile and verify accounting data, and maintain organized financial documentation	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.999	leeanh1002@gmail.com	2026-03-17 14:34:11.999	\N
LÊ THỊ THÚY HỒNG	\\x454d504c4f5945455f496d616765732f686f6e672e6c65406d70732d617369612e636f6d2e504943545552452e3038333335352e706e67	Female	Accountant	Tier 1	\N	\N	Active	\N	\N	Hanoi	hong.le@mps-asia.com	+84 985370807	124 Ngô Quyền, Quang Trung, Hà Đông, Hà Nội	Bùi Xuân Quỳnh	+84 989259234	2202002758	8017951262	\N	\N	1019853084	Vietcombank	Hà Nội	Reconciling invoices, preparing and filing tax reports, handle banking transactions\nMaintain accurate records of cash flow, manage accounts receivable/payable,\nRegularly compile and verify accounting data, and maintain organized financial documentation	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.01	leeanh1002@gmail.com	2026-03-17 14:34:12.01	\N
BÙI THỊ NHUNG	\N	Female	Technical Delivery Executive	\N	\N	\N	Inactive	\N	\N	Hanoi	nhung.bui@mps-asia.com	0932311300	Số nhà 15, Ngõ 3, Phố Đỗ Xuân Hợp, Phường Mỹ Đình I, Quận Nam Từ Liêm, Hà Nội	Thái Khác Giáp - Số nhà 15, Ngõ 3, Phố Đỗ Xuân Hợp, Mỹ Đình I, Nam Từ Liêm, Hà Nội	0378200584	0110071233	8086734043	\N	\N	0611001719799	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.284	leeanh1002@gmail.com	2026-03-17 14:34:12.284	\N
VŨ VĂN HẢI	\\x454d504c4f5945455f496d616765732f6861692e7675406d70732d617369612e636f6d2e504943545552452e3130353534382e706e67	Male	System Manager	Tier 3	\N	\N	Active	\N	\N	Hanoi	hai.vu@mps-asia.com	+84 904532299	CT2, Chung cư CBCS Bộ Công An, 43 Phạm Văn Đồng, Cổ Nhuế 2, Bắc Từ Niêm, Hà Nội	Trần Thị Nhường - Quang Trung, Thị trấn Chũ, Huyện Lục Ngạn, Tỉnh Bắc Giang	+84 972453106	0116194319	8331903261	\N	\N	0011004183012	Vietcombank	Hà Nội	Lead and manage the System team, ensuring effective project execution and technical support for System-related issues.\nDevelop and implement solutions and processes for Oracle Hardware products, including planning and conducting engineer training.	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.295	leeanh1002@gmail.com	2026-03-17 14:34:12.295	\N
NGUYỄN NGỌC ANH	\N	Male	System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	anh.nguyen@mps-asia.com	0383961660	Số 25, Ngõ 130, Tổ 7, Ngọc Thụy, Quận Long Biên, TP. Hà Nội	Nguyễn Ngọc Tùng - Số 25, Ngõ 130 Tổ 7, Ngọc Thụy, Quận Long Biên, TP. Hà Nội	0975296488	0116383065	8477236656	\N	\N	0301000357732	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.305	leeanh1002@gmail.com	2026-03-17 14:34:12.305	\N
NGUYỄN ĐÌNH BÌNH	\\x454d504c4f5945455f496d616765732f62696e682e6e677579656e406d70732d617369612e636f6d2e504943545552452e3038333132382e706e67	Male	Senior System Engineer	Tier 2	\N	\N	Active	\N	\N	Hanoi	binh.nguyen@mps-asia.com	+84 967817695	Số 5 Hẻm 6/30/14 Phố Đội Cấn, Quận Ba Đình, TP. Hà Nội	Nguyễn Văn Đoan - Số 5 Hẻm 6/30/14 Phố Đội Cấn, Quận Ba Đình, TP. Hà Nội	+84 379381974	0131087312	8494664115	\N	\N	0611001944348	Vietcombank	Hà Nội	Implement project deployments and provide technical support for System\nResearch and deploy Oracle and Redhat integration solutions\nTrain Junior SEs and new team members	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.317	leeanh1002@gmail.com	2026-03-17 14:34:12.317	\N
ĐẶNG HỮU TUẤN ANH	\\x454d504c4f5945455f496d616765732f7475616e616e682e64616e67406d70732d617369612e636f6d2e504943545552452e3038333134382e706e67	Male	System Engineer	Tier 1	\N	\N	Active	\N	\N	Hanoi	tuananh.dang@mps-asia.com	0335270067	71H ngõ Giếng Mứt, P. Bạch Mai, Q. Hai Bà Trưng, TP. Hà Nội	Đặng Quốc Huy	+84 868947832	2421654332	8466353453	\N	\N	1022262306	Vietcombank	Hà Nội	Provide technical support and health checks\nResearch and implement integration solutions for Oracle and Redhat	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.387	leeanh1002@gmail.com	2026-03-17 14:34:12.387	\N
NGUYỄN VĂN HÙNG	\\x454d504c4f5945455f496d616765732f68756e672e6e677579656e406d70732d617369612e636f6d2e504943545552452e3037323231392e6a7067	Male	Data Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	hung.nguyen@mps-asia.com	+84 964135125	Thị trấn Thanh Lãng, Huyện Bình Xuyên, Tỉnh Vĩnh Phúc	Nguyễn Văn Phong	+84 326879495	2620590330	8613567434	\N	\N	0011004434238	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.226	leeanh1002@gmail.com	2026-03-17 14:34:13.226	\N
PHẠM TẤN SANG	\\x454d504c4f5945455f496d616765732f73616e672e7068616d406d70732d617369612e636f6d2e504943545552452e3038333230332e706e67	Male	System Engineer	Tier 1	\N	\N	Active	\N	\N	Hanoi	sang.pham@mps-asia.com	+84 363046414	Số nhà 131, Tổ 13, Phường Kiến Hưng, Quận Hà Đông, TP. Hà Nội	Phạm Thị Luyến - Thôn 4 , Xã Vũ Đoài, Huyện Vũ Thư, Tỉnh Tỉnh Bình	+84 398406055	3422290395	8487755548	\N	\N	1022705410	Vietcombank	Hà Nội	Provide technical support and health checks\nResearch and implement integration solutions for Oracle and Redhat	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.398	leeanh1002@gmail.com	2026-03-17 14:34:12.398	\N
HOÀNG VĂN TIẾN	\N	Male	System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	tien.hoang@mps-asia.com	0379890372	460/ 24 Đường Khương Đình, Kim Giang, Thanh Xuân, Hà Nội, Việt Nam	Viên Thị Thu Hiền - Chung cư FiveStar, 460/ 24 Đường Khương Đình, Kim Giang, Thanh Xuân, Hà Nội	0985588293	3824574911	8291641296	\N	\N	0451000477873	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.41	leeanh1002@gmail.com	2026-03-17 14:34:12.41	\N
TRẦN DANH HẢI	\N	Male	Junior System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	hai.tran@mps-asia.com	0977442006	CT12B Kim Văn Kim Lũ, Đại Kim, Hoàng Mai	Trần Danh Thanh - Tây Thành, Yên Thành, Nghệ An	\N	\N	8634400570	\N	\N	0021000466301	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.421	leeanh1002@gmail.com	2026-03-17 14:34:12.421	\N
LÊ HẢI SƠN	\N	Male	Intern System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	haison.le286@gmail.com	0328791072	Số 176 Đông Mỹ, Huyện Thanh Trì, Thành phố Hà Nội	\N	\N	\N	8660623005	\N	\N	1015613104	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.488	leeanh1002@gmail.com	2026-03-17 14:34:12.488	\N
NGUYỄN QUANG HƯNG	\N	Male	Intern System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	quanghung111299@gmail.com	0912167510	Số 394 Trường Chinh, TP. Nam Định, Nam Định	\N	\N	\N	8589339561	\N	\N	1018866690	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.499	leeanh1002@gmail.com	2026-03-17 14:34:12.499	\N
NGUYỄN HOÀNG HIỆP	\N	Male	Junior System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	hiep.nguyen@mps-asia.com	0915748981	SN 9c, ngõ 19 Nguyễn Công Trứ, Hai Bà Trưng, Hà Nội	\N	\N	0116189722	8387751701	\N	\N	0011004043669	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.51	leeanh1002@gmail.com	2026-03-17 14:34:12.51	\N
LÊ TRỊNH THANH HIẾU	\N	Male	Trainner	\N	\N	\N	Inactive	\N	\N	Hanoi	hieulekma0726@gmail.com	0961585598	153 Triều Khúc, Thanh Xuân, Hà Nội	Trịnh Thị Thảo -  Yên Trung, Yên Định, Thanh Hóa	0398245138	\N	\N	\N	\N	0021000468162	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.521	leeanh1002@gmail.com	2026-03-17 14:34:12.521	\N
LÊ TRƯỜNG SƠN	\N	Male	System Engineer	\N	\N	\N	Inactive	\N	\N	HCMC	son.le@mps-asia.com	0934679901	558, 66 Bình Quới, Phường 27, Bình Thạnh, Thành phố Hồ Chí Minh, Việt Nam	Lê Phủ Hiền - 2/64A Đinh Tiên Hoàng, Phường 8, TP. Vĩnh Long, Tỉnh Vĩnh Long	0988260476	8622448634	8499193928	\N	\N	0531002550942	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.59	leeanh1002@gmail.com	2026-03-17 14:34:12.59	\N
LÊ VĂN THIỆN	\N	Male	Technical Service Manager	\N	\N	\N	Inactive	\N	\N	HCMC	thien.le@mps-asia.com	0933404059	A12 QL1A, Bình Chiểu, Thủ Đức, Thành phố Hồ Chí Minh, Việt Nam	Trương Thị Phương -  A12 QL1A, An Bình, Dĩ An, Bình Dương	0704844338	7914003736	8337713179	\N	\N	0071000817203	Vietcombank	HCM	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.601	leeanh1002@gmail.com	2026-03-17 14:34:12.601	\N
TRẦN NGỌC HIẾU	\\x454d504c4f5945455f496d616765732f686965752e7472616e406d70732d617369612e636f6d2e504943545552452e3039323430372e706e67	Male	Senior System Engineer	Tier 2	\N	\N	Active	\N	\N	HCMC	hieu.tran@mps-asia.com	+84 908453458	Số 131/40 Thành Thái, Phường 14, Quận 10, TP. HCM	Võ Thị Ngọc Dung	+84 937811466	0116266627	8112757931	\N	\N	0071000631444	Vietcombank	HCM	Implement project deployments and provide technical support for System\nResearch and deploy Oracle and Redhat integration solutions\nTrain Junior SEs and new team members	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.613	leeanh1002@gmail.com	2026-03-17 14:34:12.613	\N
DƯƠNG THIỆU KHANG	\\x454d504c4f5945455f496d616765732f6b68616e672e64756f6e67406d70732d617369612e636f6d2e504943545552452e3039323432342e706e67	Male	System Engineer	Tier 1	\N	\N	Active	\N	\N	HCMC	khang.duong@mps-asia.com	+84 792256646	Số 64/13, 12 Nguyên Hồng, Phường 1, Gò Vấp, Thành phố Hồ Chí Minh, Việt Nam	Hoan - 64/13/12 Nguyên Hồng, Phường 1, Quận Gò Vấp, TP. HCM	+84 2838956709	7930351943	8414532388	\N	\N	1013337953	Vietcombank	HCM	Handle part of Project deployments and technical support\nResearching and deploying integration solutions for Oracle and Redhat, and providing training to new team members.	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.623	leeanh1002@gmail.com	2026-03-17 14:34:12.623	\N
NGUYỄN VÕ MỘNG VƯƠNG	\N	Male	Junior System Engineer	\N	\N	\N	Inactive	\N	\N	HCMC	vuong.nguyen@mps-asia.com	0962213119	104/747 Nguyễn Kiệm, Phường 3, Gò Vấp, Thành phố Hồ Chí Minh, Việt Nam	Nguyễn Kim Hồng - 171/5 Lê Văn Thọ, Phường 8, Quận Gò Vấp, TP. HCM	0966919976	7936526057	8684308436	\N	\N	0911000048954	Vietcombank	HCM	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.693	leeanh1002@gmail.com	2026-03-17 14:34:12.693	\N
VŨ PHAN KHẮC THUẬN	\N	Male	Intern System Engineer	\N	\N	\N	Inactive	\N	\N	HCMC	vuphankhacthuanit@gmail.com	0389608358	Ấp Phước An , Xã Phước Thạnh , Huyện Củ Chi, TP HCM	\N	\N	\N	8592284577	\N	\N	1018916879	Vietcombank	HCM	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.704	leeanh1002@gmail.com	2026-03-17 14:34:12.704	\N
NGUYỄN KIM BẢO	\N	Male	Technical Manager	\N	\N	\N	Inactive	\N	\N	Hanoi	bao.nguyen@mps-asia.com	904669268	ĐT Dương Nội,Dương Nội,Hà Đông,Hà Nội	\N	\N	0108094027	8026255504	\N	\N	0011001391937	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.715	leeanh1002@gmail.com	2026-03-17 14:34:12.715	\N
TRẦN PHAN ANH	\N	Male	System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	anh.tran@mps-asia.com	0901700077	138A Giảng Võ,phường Kim Mã,Q.Ba Đình,HN	\N	\N	0116085403	8441828994	\N	\N	0011004005551	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.725	leeanh1002@gmail.com	2026-03-17 14:34:12.725	\N
NGUYỄN HUY ĐẠT	\N	Male	System Engineer	\N	\N	\N	Inactive	\N	\N	HCMC	dat.nguyen@mps-asia.com	0372509290	Hồ Chí Minh, Thành phố Hồ Chí Minh, Việt Nam	\N	\N	\N	8500296409	\N	\N	0721000559993	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.795	leeanh1002@gmail.com	2026-03-17 14:34:12.795	\N
NGUYỄN MẠNH CƯỜNG	\N	Male	Junior System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	cuong.nguyen@mps-asia.com	0359095243	Gia Cẩm,Việt Trì,Phú Thọ	\N	\N	\N	8481603115	\N	\N	0451000418540	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.807	leeanh1002@gmail.com	2026-03-17 14:34:12.807	\N
LÊ THỊ THANH HOA	\N	Female	Trainner	\N	\N	\N	Inactive	\N	\N	Hanoi	hoa.le@mps-asia.com	0385104111	117/94 Trần Cung, P. Cổ Nhuế, Q. Bắc Từ Liêm, TP. Hà Nội	\N	\N	\N	8670245070	\N	\N	0491000169075	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.237	leeanh1002@gmail.com	2026-03-17 14:34:13.237	\N
NGUYỄN THANH TÙNG	\\x454d504c4f5945455f496d616765732f74756e672e6e677579656e406d70732d617369612e636f6d2e504943545552452e3038333734352e706e67	Male	Solutions Director	Tier 3	\N	\N	Active	\N	\N	Hanoi	tung.nguyen@mps-asia.com	0925000538	G4-2212 Chung cư Five Star Garden - 02 Kim Giang - Thanh Xuân - Hà Nội	Phạm Thị Hằng My - G4-2212 cc Five Star Garden - 02 Kim Giang - Thanh Xuân - Hà Nội	0966833889	0110001414	8009210912	\N	\N	0071001478033	Vietcombank	Hà Nội	Identify and develop technological and product solutions for business opportunities, including analyzing requirements, preparing proposals..\nAct as a technical liaison, present complex solutions, and develop high-level architectures to address customer business problems \nLead PM Team 	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.818	leeanh1002@gmail.com	2026-03-17 14:34:12.818	\N
NGUYỄN TIẾN THÀNH	\\x454d504c4f5945455f496d616765732f7468616e682e6e677579656e406d70732d617369612e636f6d2e504943545552452e3038333735362e706e67	Male	Pre-Sales	Tier 2	\N	\N	Inactive	\N	\N	Hanoi	thanh.nguyen@mps-asia.com	0988529984	Số 8, Ngõ Trần Xuân Soạn, Hai Bà Trưng, Hà Nội	Vợ - Số 8, Ngõ Trần Xuân Soạn, Hai Bà Trưng, Hà Nội	0987848759	9708630052	8055962096	\N	\N	0451000419622	Vietcombank	Hà Nội	Evaluating and providing Oracle and Redhat solutions to meet customer needs and optimize value.\nEnsure timely response to pre-sales technical requests and proposals	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.899	leeanh1002@gmail.com	2026-03-17 14:34:12.899	\N
ĐẶNG THANH TÙNG	\\x454d504c4f5945455f496d616765732f74756e672e64616e67406d70732d617369612e636f6d2e504943545552452e3136333832392e6a7067	Male	Pre-Sale	\N	\N	\N	Inactive	\N	\N	Hanoi	tung.dang@mps-asia.com	+84 981575005	SN 22B, tổ 14B Thanh Lương, Quận Hai Bà Trưng, TP. Hà Nội	Đăng Đức Lâm - Số 3 Ngách 69 Ngõ 325 Kim Ngưu, Quận Hai Bà Trưng, TP. Hà Nội	+84 392056276	0114033126	8339168401	\N	\N	0011004397811	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.911	leeanh1002@gmail.com	2026-03-17 14:34:12.911	\N
NGUYỄN DOÃN NAM	\N	Male	Pre-Sale	\N	\N	\N	Inactive	\N	\N	Hanoi	nam.nguyen@mps-asia.com	0963166360	Số 274 Trương Định, Phường Thịnh Liệt, Quận Hoàng Mai, TP. Hà Nội	\N	\N	\N	8664923627	\N	\N	1021014124	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.921	leeanh1002@gmail.com	2026-03-17 14:34:12.921	\N
CAO XUÂN TÙNG	\N	Male	Pre-Sale	\N	\N	\N	Inactive	\N	\N	Hanoi	tung.cao@mps-asia.com	0904014739	Tổ 56,P.Hoàng Văn Thụ,Q.Hoàng Mai,Hà Nội	\N	\N	0112126262	8461596798	\N	\N	0491001888561	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:12.932	leeanh1002@gmail.com	2026-03-17 14:34:12.932	\N
HOÀNG NGỌC DƯƠNG	\\x454d504c4f5945455f496d616765732f64756f6e672e686f616e67406d70732d617369612e636f6d2e504943545552452e3130353731332e706e67	Male	Deputy Technical Director	Tier 3	\N	\N	Active	\N	\N	Hanoi	duong.hoang@mps-asia.com	+84 904339468	Phòng 3017B, Gemek Tower, Lê Trọng Tấn, An Khánh, Hoài Đức, Hà Nội	Nguyễn Thị Thu Hà _ Phòng 3107B, Gemek Tower, Lê Trọng Tấn, An Khánh, Hoài Đức, Hà Nội	+84 904653665	0109101624	0103276779	\N	\N	1013489458	Vietcombank	Hà Nội	Lead and manage the DBA team, guiding and coordinating personnel for effective project execution.\nResponsible for technical support, database management, and providing design solutions for client database systems.	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.001	leeanh1002@gmail.com	2026-03-17 14:34:13.001	\N
TRẦN ĐỨC ĐẠI (Daniel)	\\x454d504c4f5945455f496d616765732f64616e69656c2e7472616e406d70732d617369612e636f6d2e504943545552452e3131303035372e6a7067	Male	Senior DBA	Tier 2	\N	\N	Active	\N	\N	Hanoi	daniel.tran@mps-asia.com	+84 925004042	Phòng 102B - A5 Khu tập thể Kim Giang, P.Kim Giang - Thanh Xuân - Hà Nội	Nguyen Khanh Lien	+84 388109216	0111233797	8107981631	\N	\N	0021000243212	Vietcombank	Hà Nội	Implement project deployments and provide technical support for DB\nPropose solutions for customer issues while providing direct guidance and training to project engineers	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.011	leeanh1002@gmail.com	2026-03-17 14:34:13.011	\N
NGUYỄN LÊ DUY QUANG	\N	Male	DBA	\N	\N	\N	Inactive	\N	\N	Hanoi	quang.nguyen@mps-asia.com	0914862616	56 ngõ 11/206 Trường Chinh, Phường Phương Liệt, Quận Thanh Xuân, TP. Hà Nội	Phạm Phương Nga - Số 56 ngõ 11/206 Trường Chinh, Phường Phương Liệt, Quận Thanh Xuân, TP. Hà Nội	0836863663	2715032584	8402722088	\N	\N	0351000909418	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.022	leeanh1002@gmail.com	2026-03-17 14:34:13.022	\N
NGUYỄN HỮU ĐƯỢC	\\x454d504c4f5945455f496d616765732f64756f632e6e677579656e406d70732d617369612e636f6d2e504943545552452e3033323231322e6a7067	Male	Junior DBA	\N	\N	\N	Inactive	\N	\N	Hanoi	duoc.nguyen@mps-asia.com	+84 979325623	Số 16 Hàng Khoai, Phường Đồng Xuân, Quận Hoàn Kiếm, TP. Hà Nội	Nguyễn Hữu Hiếu - Số 16 Hàng Khoai, Phường Đồng Xuân, Quận Hoàn Kiếm, TP. Hà Nội	+84 94822965	0122650030	8591293378	\N	\N	0021000387748	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.033	leeanh1002@gmail.com	2026-03-17 14:34:13.033	\N
ĐỒNG XUÂN ANH	\\x454d504c4f5945455f496d616765732f616e682e646f6e67406d70732d617369612e636f6d2e504943545552452e3039333132302e706e67	Male	DBA	Tier 2	\N	\N	Active	\N	\N	Hanoi	anh.dong@mps-asia.com	+84 961119698	C3 Hoàng Ngọc Phách, Phường Láng Hạ, Quận Đống Đa, TP. Hà Nội	Đồng Xuân Toàn - Tổ 20B Quang Trung, Uông Bí, Quảng Ninh	+84 912005522	2220543969	8603138387	\N	\N	1017657492	Vietcombank	Hà Nội	Implement project deployments and provide technical support for DB\nProvide training for Junior DBAs	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.103	leeanh1002@gmail.com	2026-03-17 14:34:13.103	\N
ĐỖ TỨ HẢI	\\x454d504c4f5945455f496d616765732f6861692e646f406d70732d617369612e636f6d2e504943545552452e3130303334302e6a7067	Male	Junior DBA	\N	\N	\N	Inactive	\N	\N	Hanoi	hai.do@mps-asia.com	+84 857103115	Số 3, Ngõ 4 Kiều Mai, Phường Phúc Diễn, Quận Bắc Từ Liêm, TP. Hà Nội	Đỗ Chí Thanh - Khu 15 Xã Cao Xá, Huyện Lâm Thao, Phú Thọ	+84 365682578	2521085506	8499732390	\N	\N	0801000258149	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.114	leeanh1002@gmail.com	2026-03-17 14:34:13.114	\N
HÀ THẾ LỰC	\N	Male	Fresher DBA	\N	\N	\N	Inactive	\N	\N	Hanoi	luc.ha@mps-asia.com	0398521122	Số 244 Trần Cung, Quận Bắc Từ Liêm, TP. Hà Nội	\N	\N	\N	8563634587	\N	\N	1014921800	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.124	leeanh1002@gmail.com	2026-03-17 14:34:13.124	\N
NGUYỄN VĂN DŨNG	\N	Male	Trainner DBA	\N	\N	\N	Inactive	\N	\N	Hanoi	dung.nguyen1@mps-asia.com	09858121997	39 Lê Văn Lương - Thanh Xuân - Hà Nội	\N	\N	\N	8644012707	\N	\N	\N	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.135	leeanh1002@gmail.com	2026-03-17 14:34:13.135	\N
HOÀNG ANH HẢI	\\x454d504c4f5945455f496d616765732f6861692e686f616e67406d70732d617369612e636f6d2e504943545552452e3135343334342e6a7067	Male	Deputy New Production Manager	\N	\N	\N	Inactive	\N	\N	Hanoi	hai.hoang@mps-asia.com	+84 368818919	P1405, CT13, Khu đô thị mới Tứ Hiệp, Tứ Hiệp, Thanh Trì, Hà Nội	Hoàng Xuân Lan - Thôn 2, Xã Minh Tân, Huyện Kiến Xương, Tỉnh Thái Bình	+84 968007572	0114115360	8356653849	\N	\N	0011004417844	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.205	leeanh1002@gmail.com	2026-03-17 14:34:13.205	\N
NGUYỄN NGỌC DŨNG	\N	Male	Junior BigData Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	dung.nguyen@mps-asia.com	0398775555	Chung cư Sunshine Garden, Dương Văn Bé, Hoàng Mai, HN	\N	\N	\N	8612334243	\N	\N	1013471896	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.216	leeanh1002@gmail.com	2026-03-17 14:34:13.216	\N
NGUYỄN THỊ THÚY VÂN	\\x454d504c4f5945455f496d616765732f76616e2e6e677579656e406d70732d617369612e636f6d2e504943545552452e3039323532362e706e67	Female	QA Executive	Tier 1	\N	\N	Active	\N	\N	HCMC	van.nguyen@mps-asia.com	+84 368324881	Tổ dân phố số 05, Thị trấn Vạn Giã, Huyện Vạn Ninh, Tỉnh Khánh Hoà	Nguyễn Hoàng Vũ - 55 Lê Đại Hành, Vạn Giã, Vạn Ninh, Khánh Hòa	+84 384757927	5621564940	8503567093	\N	\N	0481000850337	Vietcombank	HCM	Oversee and ensure engineers complete tasks according to SLA and processes\nPrepare regular technical reports as required, and update necessary data in the TRC system	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.307	leeanh1002@gmail.com	2026-03-17 14:34:13.307	\N
TRƯƠNG THÚY PHƯỢNG	\\x454d504c4f5945455f496d616765732f7068756f6e672e7472756f6e67406d70732d617369612e636f6d2e504943545552452e3039323534302e706e67	Female	Service Coordinator	Tier 1	\N	\N	Active	\N	\N	Hanoi	phuong.truong@mps-asia.com	+84 777435887	Số 36B2, Ngõ 28 Trương Định, Phường Trương Định, Quận Hai Bà Trưng, Hà Nội	Phan Anh Vũ - Số 36B2, Ngõ 28 Trương Định, Phường Trương Định, Quận Hai Bà Trưng, Hà Nội	+84 989486093	4815022557	8424991479	\N	\N	1017188104	Vietcombank	Hà Nội	Handle Technical Support requests for Vietnam, ensuring adherence to SLAs and process requirements.\nMonitor and update ticketing systems, and prepare technical documents and reports	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.319	leeanh1002@gmail.com	2026-03-17 14:34:13.319	\N
HOÀNG MINH NGỌC	\\x454d504c4f5945455f496d616765732f6e676f632e686f616e67406d70732d617369612e636f6d2e504943545552452e3039323531352e706e67	Female	Project Manager	Tier 2	\N	\N	Active	\N	\N	Hanoi	ngoc.hoang@mps-asia.com	0902220252	Số 45, Ngõ 8 Tôn Thất Thiệp, Phường Điện Biên, Quận Ba Đình, TP. Hà Nội	Hoàng Quốc An - Số 45, ngõ 8 Tôn Thất Thiệp, Điện Biên, Ba Đình, Hà Nội	0912170784	9715013542	8356175818	\N	\N	21000341998	Vietcombank	Hà Nội	Coordinate with internal resources, clients, and partners to execute projects\nPrepare project plans, monitor progress, manage change requests, and provide status reports and post-project evaluations	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.329	leeanh1002@gmail.com	2026-03-17 14:34:13.329	\N
LÊ THỊ HUYỀN LINH	\\x454d504c4f5945455f496d616765732f6c696e682e6c65406d70732d617369612e636f6d2e504943545552452e3034323933342e6a7067	Female	Junior Technical Coordinator	\N	\N	\N	Inactive	\N	\N	Hanoi	linh.le@mps-asia.com	+84 834080089	Số 18, Ngách 28 Ngõ 41 Tương Mai, Phường Giáp Bát, Quận Hoàng Mai, TP. Hà Nội	Nguyễn Thị Hòa - SN 17, ngõ 2 Đường Mạc Thị Bưởi K1, P. Trung Đô, TP Vinh, Tỉnh Nghệ An	+84 918007873	4220507497	8699887881	\N	\N	9834080089	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.34	leeanh1002@gmail.com	2026-03-17 14:34:13.34	\N
CHAN MYAE AUNG	\\x454d504c4f5945455f496d616765732f6368616e2e6d7961652e61756e67406d70732d617369612e636f6d2e504943545552452e3130333632392e706e67	Male	Senior System Engineer	Tier 2	\N	\N	Active	\N	\N	Yangon	chan.myae.aung@mps-asia.com	+95 9420089076	No.261, Thura (9) st, (9) Ward, South Oakkalapa Tsp, Yangon	Myo Thandar Oo (wife)	+95 9253489157	130413821176	14175	\N	\N	0200201010027788	AYA Bank	Yangon	Implement project deployments and provide technical support for System\nResearch and deploy Oracle and Redhat integration solutions\nTrain Junior SEs and new team members	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.41	leeanh1002@gmail.com	2026-03-17 14:34:13.41	\N
NAING KO MIN	\\x454d504c4f5945455f496d616765732f6d696e2e6e61696e67406d70732d617369612e636f6d2e504943545552452e3130333630372e706e67	Male	Senior System Engineer	Tier 2	\N	\N	Active	\N	\N	Yangon	min.naing@mps-asia.com	+95 9799442767	32 Zayar Thiri St, Yangon, Myanmar (Miến Điện)	Htoo Amei Naing - Wife	+95 9420099355	1304138211782	14176	\N	\N	0200201010027791	AYA Bank	Yangon	Implement project deployments and provide technical support for System\nResearch and deploy Oracle and Redhat integration solutions\nTrain Junior SEs and new team members	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.422	leeanh1002@gmail.com	2026-03-17 14:34:13.422	\N
SHALOM SHAMAREE	\N	Female	Sales Admin	\N	\N	\N	Inactive	\N	\N	Yangon	shalom.shamaree@mps-asia.com	959793535937	No. 40, Room 303, Sagarwar Street, Hlaing TS, Yangon. Myanmar.	\N	\N	1304138518871	\N	\N	\N	0086201010062756	AYA Bank	Yangon	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.432	leeanh1002@gmail.com	2026-03-17 14:34:13.432	\N
NAW LER LAH WAH	\\x454d504c4f5945455f496d616765732f61646d696e5f6d6d406d70732d617369612e636f6d2e504943545552452e3130333434372e706e67	Female	Operation Admin	Tier 1	\N	\N	Active	\N	\N	Yangon	admin_mm@mps-asia.com	+95 9444952717	No.555, U Tun Shein Street, 2 Ward, Mayangone Township. Yangon.	Lay Bwe Moo - Sister	+95 9268845846	1304138518872	\N	\N	\N	0225201010001227	AYA Bank	Yangon	Perform administrative tasks, organize internal company events, and support customs clearance and documentation processes for for MM Office 	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.442	leeanh1002@gmail.com	2026-03-17 14:34:13.442	\N
HAY MON SOE	\\x454d504c4f5945455f496d616765732f6861792e736f65406d70732d617369612e636f6d2e504943545552452e3130333530372e706e67	Female	QA Executive	Tier 2	\N	\N	Active	\N	\N	Yangon	hay.soe@mps-asia.com	+95 9256223639	No-144, Pantita Street ,Insein Road, Hlaing Township,Yangon	Daw Wai Wai Lwin (Mother)	+95 9899902490	\N	\N	\N	\N	\N	\N	\N	Handle Technical Support requests & part of Deployment projects for Myanmar, ensuring adherence to SLAs and process requirements.\nMonitor and update ticketing systems, and prepare technical documents and reports	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.512	leeanh1002@gmail.com	2026-03-17 14:34:13.512	\N
ZAW LIN HTIKE	\\x454d504c4f5945455f496d616765732f7a61772e6874696b65406d70732d617369612e636f6d2e504943545552452e3130333334342e706e67	Male	Sales Director	Tier 3	\N	\N	Active	\N	\N	Yangon	zaw.htike@mps-asia.com	+95 9955120777	No.49, Kyaung Gone 2 Street, Hlaing Township - Yangon	May Thin Khaing (Wife)	+95 9451967696	\N	\N	\N	\N	\N	\N	\N	Developing strategic sales plans, building key customer relationships for Non-Vietnam region	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.532	leeanh1002@gmail.com	2026-03-17 14:34:13.532	\N
KAUNG SAT NAING	\\x454d504c4f5945455f496d616765732f6b61756e672e6e61696e67406d70732d617369612e636f6d2e504943545552452e3130333535302e706e67	Male	Junior System Engineer	Tier 1	\N	\N	Active	\N	\N	Yangon	kaung.naing@mps-asia.com	+95 9451535753	No.814, Kyaung Gone 3 Street, Thanlane, Hlaing Township - Yangon	Aung Kyaw San - Brother	+95 9444507623	\N	\N	\N	\N	\N	\N	\N	Provide technical support and health checks\nResearch and implement integration solutions for Oracle and Redhat	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.542	leeanh1002@gmail.com	2026-03-17 14:34:13.542	\N
HTOO SATT WAI	\\x454d504c4f5945455f496d616765732f68746f6f2e73617474776169406d70732d617369612e636f6d2e504943545552452e3039353832332e6a7067	Male	Junior System Engineer	\N	\N	\N	Inactive	\N	\N	Yangon	htoo.sattwai@mps-asia.com	+95 9779376477	No113, Aung Shwe Sin Street, Shwe Pauk Kan, North Okkalapa Tsp, Yangon	Kay Khine Soe	+95 9974778087	\N	\N	\N	\N	\N	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.615	leeanh1002@gmail.com	2026-03-17 14:34:13.615	\N
SHWE SIN PYAE SONE	\\x454d504c4f5945455f496d616765732f7368776573696e2e736f6e65406d70732d617369612e636f6d2e504943545552452e3130333532372e706e67	Female	DBA	Tier 1	\N	\N	Active	\N	\N	Yangon	shwesin.sone@mps-asia.com	+95 9963193655	No.517, 47 Ward, Banyardala Street, North Dagon - Yangon	Kye Mone Oo (Sister)	+95 172617	\N	\N	\N	\N	\N	\N	\N	Implement project deployments and provide technical support for DB\nProvide training for Junior DBAs	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.629	leeanh1002@gmail.com	2026-03-17 14:34:13.629	\N
NGUYỄN NHẬT LOAN ANH	\N	Female	Appsheet Dev	IC1	\N	\N	Active	\N	\N	HCMC	loananh.nguyen@cp-invest.net	0931093738	\N	Mẹ	HCM	000	8377988500	\N	\N	1047514502	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.663	leeanh1002@gmail.com	2026-03-17 14:34:15.663	\N
CHANTHEA SUY	\\x454d504c4f5945455f496d616765732f6368616e746865612e737579406d70732d617369612e636f6d2e504943545552452e3034353231362e706e67	Male	Sales Manager	Tier 2	\N	\N	Active	\N	\N	Phnom Penh	chanthea.suy@mps-asia.com	+85 589755859	No 153 Pongtek Sangkat , Doungkor District, Phnom Penh City, Cambodia	Juody Sok	+85 86503986	\N	\N	\N	\N	22000110324810	Acleda Bank	Phnom Penh	Develop and execute sales strategies\nOversee customer relationships with clients in Cambodia market	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.639	leeanh1002@gmail.com	2026-03-17 14:34:13.639	\N
SOMBATH VAT 	\\x454d504c4f5945455f496d616765732f736f6d626174682e766174406d70732d617369612e636f6d2e504943545552452e3039353032332e706e67	Male	Presales & System Engineer	Tier 1	\N	\N	Active	\N	\N	Phnom Penh	sombath.vat@mps-asia.com	+85 587221434	#26, Street J, Borey KC, Sangkat Kakap, Phnom Penh, Cambodia	UCH Sreynich	+855 963640206	\N	\N	\N	\N	38640420289414	Acleda Bank	Phnom Penh	Provide technical support and implementation for company projects,\nRecommend solutions that meet client requirements and optimize value	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.65	leeanh1002@gmail.com	2026-03-17 14:34:13.65	\N
NGUYỄN THÙY DƯƠNG	\\x454d504c4f5945455f496d616765732f64756f6e672e6e677579656e406d70732d617369612e636f6d2e504943545552452e3038333733302e706e67	Female	Executive Assistant	Tier 1	\N	\N	Active	\N	\N	Hanoi	duong.nguyen@mps-asia.com	+84 961443688	Đội 9, Thôn Nhị Khê, Xã Nhị Khê, Huyện Thường Tín, TP. Hà Nội	Nguyễn Thị Hiền	+84 392554319	0122772867	8119756493	\N	\N	9961443688	Vietcombank	Hà Nội	Provide admin support, coordinating with departments as directed by the MD; organize meetings, take meetings minutes. \nDevelop marketing plans, and assist in organizing company events	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.718	leeanh1002@gmail.com	2026-03-17 14:34:13.718	\N
THÁI KHẮC GIÁP	\\x454d504c4f5945455f496d616765732f676961702e74686169406d70732d617369612e636f6d2e504943545552452e3130343033362e6a7067	Male	Deputy Technical Director - Regional Service Delivery	\N	\N	\N	Inactive	\N	\N	Hanoi	giap.thai@mps-asia.com	+84 378200584	Chung cư Báo Nhân Dân, Xuân Phương, Nam Từ Liêm, Hà Nội	Bùi Thị Nhung	+84 932311300	0111224670	8022464218	\N	\N	0611001745342	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.73	leeanh1002@gmail.com	2026-03-17 14:34:13.73	\N
NGUYỄN ĐỨC DŨNG	\\x454d504c4f5945455f496d616765732f647a756e672e6e677579656e406d70732d617369612e636f6d2e504943545552452e3038333833372e706e67	Male	Sales Director	Tier 3	\N	\N	Active	\N	\N	Hanoi	dzung.nguyen@mps-asia.com	+84 903096686	12 Hàng Điếu, Cửa Đông, Hoàn Kiếm, Hà Nội, Việt Nam	Phạm Diễm Ngọc	+84 888446686	0105010487	8527691854	\N	\N	0451001665453	Vietcombank	Hà Nội	Developing strategic sales plans, building key customer relationships for HCM region and selected clients in Hanoi\nLead Sales Operations team	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.746	leeanh1002@gmail.com	2026-03-17 14:34:13.746	\N
LÊ HỮU THẮNG	\\x454d504c4f5945455f496d616765732f7468616e672e6c65406d70732d617369612e636f6d2e504943545552452e3038333235332e706e67	Male	DBA	Tier 2	\N	\N	Active	\N	\N	Hanoi	thang.le@mps-asia.com	+84 0917353791	Số nhà 18E, 219/97/5 Định Công Thượng, Phường Định Công, Quận Hoàng Mai, TP. Hà Nội	Lê Hoàng Lan	+84 978879244	3321037270	8651500180	\N	\N	1028548340	Vietcombank	Hà Nội	Implement project deployments and provide technical support for DB\nProvide training for Junior DBAs	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.819	leeanh1002@gmail.com	2026-03-17 14:34:13.819	\N
NGÔ HÙNG CƯỜNG	\\x454d504c4f5945455f496d616765732f63756f6e672e6e676f406d70732d617369612e636f6d2e504943545552452e3037313332322e6a7067	Male	System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	cuong.ngo@mps-asia.com	+84 944030016	32 Hàng Đồng, Quang Trung, TP. Nam Định, Nam Định, Việt Nam	Ngô Thị Lan Anh	+84 936837686	3620205389	8441337114	\N	\N	0961000042479	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.832	leeanh1002@gmail.com	2026-03-17 14:34:13.832	\N
TRẦN THÙY LINH	\\x454d504c4f5945455f496d616765732f61646d696e5f686e406d70732d617369612e636f6d2e504943545552452e3038333731372e706e67	Female	Operation Admin	Tier 1	\N	\N	Active	\N	\N	Hanoi	admin_hn@mps-asia.com	+84 392997662	Số 3, ngõ 219/111 Định Công Thượng, Hoàng Mai, Hà Nội	Trần Đình Dương	+84 984650057	0122915901	8609334395	\N	\N	0301000420018	Vietcombank	Hà Nội	Perform administrative tasks, organize internal company events, and support customs clearance and documentation processes for for HN Office 	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.843	leeanh1002@gmail.com	2026-03-17 14:34:13.843	\N
AYE MYAT THEINGI	\\x454d504c4f5945455f496d616765732f6179652e746865696e6769406d70732d617369612e636f6d2e504943545552452e3130333430382e706e67	Female	Sales Admin	Tier 1	\N	\N	Active	\N	\N	Yangon	aye.theingi@mps-asia.com	+95 9962609285	No (113), Thu Khu Ma Street, Bahan,Township, Infront of Yankin Center, Yangon, Myanmar	Min Thant Ko	+95 9971584998	\N	8767534005	\N	\N	\N	\N	\N	Handle Sales administration for Non-Vietnam\nConduct market research to identify and pursue new sales opportunities \nFacilitate client meetings, handle negotiations, and prepare comprehensive sales reports and presentations	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.854	leeanh1002@gmail.com	2026-03-17 14:34:13.854	\N
LƯU ĐỨC MINH	\\x454d504c4f5945455f496d616765732f6d696e682e6c7575406d70732d617369612e636f6d2e504943545552452e3038333831372e706e67	Male	Junior Presales	Tier 1	\N	\N	Active	\N	\N	Hanoi	minh.luu@mps-asia.com	+84 972453628	Số nhà 27, Ngách 36, Ngõ 203 Kim Ngưu, Phường Thanh Lương, Quận Hai Bà Trưng, TP. Hà Nội	Lê Thị Lan	+84 868281068	0128133112	8767534005	\N	\N	1029944260	Vietcombank	Hà Nội	Research and analyze Oracle's solutions and products\nAssist Presales in gathering client system inputs and completing project Master Plan documents, bidding documents	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.922	leeanh1002@gmail.com	2026-03-17 14:34:13.922	\N
VĂN VŨ HOÀNG LONG	\\x454d504c4f5945455f496d616765732f6c6f6e672e76616e406d70732d617369612e636f6d2e504943545552452e3039323434342e706e67	Male	Junior System Engineer	Tier 1	\N	\N	Active	\N	\N	HCMC	long.van@mps-asia.com	+84 796464716	142 Trần Mai Ninh, Phường 12, Tân Bình, Thành phố Hồ Chí Minh, Việt Nam	Nguyễn Thị Đến	+84 326522706	5221681687	8585416712	\N	\N	9796464716	Vietcombank	HCM	Provide technical support and health checks\nResearch and implement integration solutions for Oracle and Redhat	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.934	leeanh1002@gmail.com	2026-03-17 14:34:13.934	\N
BÙI THỊ QUYÊN	\\x454d504c4f5945455f496d616765732f717579656e2e627569406d70732d617369612e636f6d2e504943545552452e3037323933372e6a7067	Female	Junior Data Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	quyen.bui@mps-asia.com	+84 366337031	Tiền Phong, Vĩnh Bảo, Hải Phòng, Việt Nam	Bùi Thị Quế	+84 366947146	\N	8513741174	\N	\N	1028537322	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.945	leeanh1002@gmail.com	2026-03-17 14:34:13.945	\N
LÊ BÁ HOÀN	\\x454d504c4f5945455f496d616765732f686f616e2e6c65406d70732d617369612e636f6d2e504943545552452e3130353734382e706e67	Male	Cloud Engineer	Tier 1	\N	\N	Active	\N	\N	Hanoi	hoan.le@mps-asia.com	+84 387191511	Thôn Đồng Ao, Xã Thanh Thủy, Huyện Thanh Liêm, Hà Nam	Lê Hồng Lâm	+84 348651918	3520500536	8729586122	\N	\N	1029240778	Vietcombank	Hà Nội	Research, integrate, deploy, and support Oracle Middleware, Weblogic, and Oracle Cloud projects, as well as explore and apply Cloudera, Hadoop, and Oracle Big Data solutions.\nConduct internal training and provide end-user support	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:13.955	leeanh1002@gmail.com	2026-03-17 14:34:13.955	\N
VŨ ĐỨC MẠNH	\N	Male	AI Engineer	IC1	\N	\N	Active	\N	\N	Hanoi	manh.vu@cp-invest.net	0335326876	\N	Me	01111	001122	8693836390	\N	\N	1335326876	Vietcombank	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.674	leeanh1002@gmail.com	2026-03-17 14:34:15.674	\N
ZIN WINE	\\x454d504c4f5945455f496d616765732f7a696e2e77696e65406d70732d617369612e636f6d2e504943545552452e3130333432382e706e67	Male	Pre-Sales	Tier 2	\N	\N	Active	\N	\N	Yangon	zin.wine@mps-asia.com	+95 9975076041	No(62),Tawpulwe Qtr,  Kungyangon Tsp, Yangon, Myanmar	Daw Than Than Sint	+959790799034	\N	\N	\N	\N	\N	\N	\N	Analyze client requirements, prepare proposals, and deliver technical support for complex solutions\nPresent and design value-driven architectures using Oracle and Red Hat solutions	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.024	leeanh1002@gmail.com	2026-03-17 14:34:14.024	\N
ĐẶNG LƯU MỸ HUYỀN	\\x454d504c4f5945455f496d616765732f687579656e2e64616e67406d70732d617369612e636f6d2e504943545552452e3032323832352e6a7067	Female	Technical Service Delivery 	\N	\N	\N	Inactive	\N	\N	Hanoi	huyen.dang@mps-asia.com	+84 917524320	Số 73H ô 17 Phường Hạ Long, TP. Nam Định	Lưu Thị Thu Hương	+84 946635686	\N	8649326143	\N	\N	1037075219	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.036	leeanh1002@gmail.com	2026-03-17 14:34:14.036	\N
NGUYỄN TỰ TÙNG	\\x454d504c4f5945455f496d616765732f74756e672e6e74406d70732d617369612e636f6d2e504943545552452e3130353835302e706e67	Male	Fresher DBA	Intern/Fresher	\N	\N	Inactive	\N	\N	Hanoi	tung.nt@mps-asia.com	+84 842013095	Tổ dân phố 10 Đồng Phú, TP. Đồng Hới, Tỉnh Quảng Bình	Nguyễn Tự Đồng	+84 913013983	4420077229	8830286529	\N	\N	1037981725	Vietcombank	Hà Nội	Will be trained in database management and assist DBAs with tasks\nParticipate in technical support/healthcheck as needed	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.047	leeanh1002@gmail.com	2026-03-17 14:34:14.047	\N
LÊ XUÂN LINH	\\x454d504c4f5945455f496d616765732f7875616e6c696e682e6c65406d70732d617369612e636f6d2e504943545552452e3038333330372e706e67	Male	Junior DBA	Tier 1	\N	\N	Active	\N	\N	Hanoi	xuanlinh.le@mps-asia.com	+84 936155808	Tổ 12 Yên Sở, Hoàng Mai, Hà Nội	Nguyễn Thị Hương	+84 778417419	0122976238	8677307304	\N	\N	9936155808	Vietcombank	Hà Nội	Provide technical support and conduct health checks for DB	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.057	leeanh1002@gmail.com	2026-03-17 14:34:14.057	\N
NGUYỄN KIM TOÀN	\\x454d504c4f5945455f496d616765732f746f616e2e6e677579656e406d70732d617369612e636f6d2e504943545552452e3130353831332e706e67	Male	Junior DBA	Tier 1	\N	\N	Active	\N	\N	Hanoi	toan.nguyen@mps-asia.com	+84 828978666	Phượng Đồng, Phụng Châu, Chương Mỹ, Hà Nội	Nguyễn Kim Hướng	+84 985324038	0120601489	8830837938	\N	\N	1037975165	Vietcombank	Hà Nội	Provide technical support and conduct health checks for DB	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.127	leeanh1002@gmail.com	2026-03-17 14:34:14.127	\N
NGUYỄN THỊ THU PHƯƠNG	\N	Female	Fresher Technical Coordinator	\N	\N	\N	Inactive	\N	\N	Hanoi	phuong.nguyen@mps-asia.com	+84 966158935	Đông Thượng, Gia Tân, Gia Viễn, Ninh Bình	Nguyễn Thị Nở	+84 975840076	\N	8837723626	\N	\N	9966158935	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.137	leeanh1002@gmail.com	2026-03-17 14:34:14.137	\N
TẠ CÔNG THUẬN	\N	Male	Intern System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	torek3k@gmail.com	+84 936284998	La Phù, Hoài Đức, Hà Nội, Việt Nam	Tạ Công Huy	+84 904795092	\N	8758424447	\N	\N	1040520715	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.148	leeanh1002@gmail.com	2026-03-17 14:34:14.148	\N
PHẠM ANH MINH	\N	Male	Intern System Engineer	\N	\N	\N	Inactive	\N	\N	Hanoi	p.a.minh245@gmail.com	+84 981447508	Lập Thành, Hợp Hưng, Vụ Bản, Nam Định	Phạm Văn Toán	+84 354555565	\N	8841265552	\N	\N	1981447508	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.158	leeanh1002@gmail.com	2026-03-17 14:34:14.158	\N
ĐỖ THU HUYỀN	\\x454d504c4f5945455f496d616765732f687579656e2e646f406d70732d617369612e636f6d2e504943545552452e3130323531312e6a7067	Female	Service Coordinator	\N	\N	\N	Inactive	\N	\N	Hanoi	huyen.do@mps-asia.com	+84 366754234	Số 12, ngách 144/4 Quan Nhân, Nhân Chính, Thanh Xuân, Hà Nội	Nguyễn Thị Đào	+84 363710012	\N	8519407063	\N	\N	\N	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.229	leeanh1002@gmail.com	2026-03-17 14:34:14.229	\N
ĐỖ HOÀNG NGÂN	\\x454d504c4f5945455f496d616765732f6e67616e2e646f406d70732d617369612e636f6d2e504943545552452e3038333534302e706e67	Female	Service Coordinator	Tier 1	\N	\N	Active	\N	\N	Hanoi	ngan.do@mps-asia.com	+84 988766179	P504 B14 Kim Liên, Đống Đa, Hà Nội	Nguyễn Văn Thuật	+84 987299621	0110032910	0103861709	\N	\N	0011001054505	Vietcombank	Hà Nội	Handle Technical Support requests for Cambodia & all Health Check tasks, ensuring adherence to SLAs and process requirements.\nMonitor and update ticketing systems, and prepare technical documents and reports	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.248	leeanh1002@gmail.com	2026-03-17 14:34:14.248	\N
NGUYỄN NHẬT LOAN ANH	\\x454d504c4f5945455f496d616765732f6c6f616e616e682e6e677579656e406d70732d617369612e636f6d2e504943545552452e3130333133372e6a7067	Female	Appsheet Developer	Tier 1	\N	\N	Active	\N	\N	HCMC	loananh.nguyen@mps-asia.com	+84 931093738	Ấp Cầu Đồn, thị trấn Huỳnh Hữu Nghĩa, Mỹ Tú, Sóc Trăng	Nguyễn Thị Hồng Thắm	+84 394407324	9422830244	8377988500	\N	\N	1047514502	Vietcombank	Bình Dương	Customize & develop applications using Appsheet, Google Sheets, and Locker Studio to meet internal project requirements. \nCollaborate with teams to gather technical specifications, optimize performance, and provide technical support	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.331	leeanh1002@gmail.com	2026-03-17 14:34:14.331	\N
NGUYỄN HƯƠNG GIANG (Evelyn)	\\x454d504c4f5945455f496d616765732f6576656c796e2e6e677579656e406d70732d617369612e636f6d2e504943545552452e3039323635302e706e67	Female	Junior Sales Admin	Tier 1	\N	\N	Active	\N	\N	Hanoi	evelyn.nguyen@mps-asia.com	+84 963961501	Số 6 ngách 858/12 Kim Giang, Thanh Liệt, Thanh Trì, Hà Nội	Nguyễn Thị Thanh Hương	+84 766112466	0129351727	8673954004	\N	\N	0021000467856	Vietcombank	Hà Nội	Handle sales administration tasks in Vietnam	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.343	leeanh1002@gmail.com	2026-03-17 14:34:14.343	\N
VŨ ĐỨC MẠNH	\\x454d504c4f5945455f496d616765732f6d616e682e7675406d70732d617369612e636f6d2e504943545552452e3038333630342e706e67	Male	AI Engineer	Tier 1	\N	\N	Active	\N	\N	Hanoi	manh.vu@mps-asia.com	+84 335326876	Thôn Vũ Xá, Xã Quang Khải, Huyện Tứ Kỳ, Tỉnh Hải Dương	Vũ Văn Hội	+84 796329733	\N	8693836390	\N	\N	1335326876	Vietcombank	Hà Nội	Research and develop AI solutions to enhance labor productivity and optimize company workflows\nAnalyze, build, and evaluate AI models to improve product/service quality and propose effective AI tools, ensuring successful integration with other department	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.354	leeanh1002@gmail.com	2026-03-17 14:34:14.354	\N
TRẦN ĐỨC ĐẠI (Dylan)	\\x454d504c4f5945455f496d616765732f64796c616e2e7472616e406d70732d617369612e636f6d2e504943545552452e3038333631392e706e67	Male	AI-Dev Engineer	Tier 1	\N	\N	Active	\N	\N	Hanoi	dylan.tran@mps-asia.com	+84 961697384	Thôn Tràng, Xã Trịnh Xá, TP. Phủ Lý, Hà Nam	Trần Đức Thắng 	+84 896024423	\N	8886243767	\N	\N	9528010731	Vietcombank	Hà Nội	Receive training in AI technologies and tools like Appsheet, Google Sheets, and Locker Studio. Assist in researching, analyzing, and developing AI models to enhance company processes and product/service quality, customizing existing applications and providing technical support	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.364	leeanh1002@gmail.com	2026-03-17 14:34:14.364	\N
TRẦN ĐỨC ĐẠI	\N	Male	AI-Dev Engineer	IC1	\N	\N	Active	\N	\N	Hanoi	dai.tran@cp-invest.net	0961697384	\N	Me	0111	01122	8886243767	\N	\N	9528010731	Vietcombank	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.687	leeanh1002@gmail.com	2026-03-17 14:34:15.687	\N
CHUE CHUE THANT	\\x454d504c4f5945455f496d616765732f636875652e7468616e74406d70732d617369612e636f6d2e504943545552452e3130333332372e706e67	Female	Senior Sales Manager	Tier 2	\N	\N	Active	\N	\N	Yangon	chuechuethant@gmail.com	+95 9445677911	No.87, Marlarmyaing 4th Street,16 Ward, Hlaing Tsp, Yangon,Myanmar	Mr. Lin Htet	+95 095409421	\N	\N	\N	\N	20028924265	AYA Bank	Myanmar	Develop and execute sales strategies\nOversee customer relationships with some key clients in MM market	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.434	leeanh1002@gmail.com	2026-03-17 14:34:14.434	\N
LÊ QUANG HUY	\\x454d504c4f5945455f496d616765732f6c657175616e6768757932383036303140676d61696c2e636f6d2e504943545552452e3038333232372e706e67	Male	Intern System Engineer	Intern/Fresher	\N	\N	Inactive	\N	\N	Hanoi	lequanghuy280601@gmail.com	+95 582008615	Tổ dân phố số 2, Thị trấn Tiền Hải, Huyện Tiền Hải, Tỉnh Thái Bình	Ngô Thị Huỳnh Chi	+84 359637943	\N	8865211348	\N	\N	9372496028	Vietcombank	Hà Nội	Will be trained for Oracle and Redhat technology products, including servers, storage devices, and systems\nParticipate in technical support/healthcheck as needed	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.445	leeanh1002@gmail.com	2026-03-17 14:34:14.445	\N
TRẦN TUẤN ANH	\\x454d504c4f5945455f496d616765732f7475616e616e682e7472616e406d70732d617369612e636f6d2e504943545552452e3038333432312e706e67	Male	Project & Service Delivery Manager	Tier 2	\N	\N	Active	\N	\N	Hanoi	tuananh.tran@mps-asia.com	+84 988947858	Nhà A12, Phường Thanh Xuân Bắc, Quận Thanh Xuân, TP. Hà Nội	Phan Vân Giang	+84 942992981	0112128126	8805694362	\N	\N	0451000226514	Vietcombank	Hà Nội	Lead PM & Service Delivery teams in Vietnam and Non-Vietnam\nManage post-sales technical support requests, coordinate with the technical team to ensure project execution aligns with processes and SLA	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.455	leeanh1002@gmail.com	2026-03-17 14:34:14.455	\N
ĐINH VĂN DŨNG	\N	Male	System Engineer	Tier 1	\N	\N	Active	\N	\N	Hanoi	dinh.van.dung@mps-asia.com	+84 982836265	307-L12b7 Khu Pruksa Town, An Đồng, An Dương, Hải Phòng	Nguyễn Thị Kim Chuyên	+84 788377805	7937437723	8718613952	\N	\N	1050681815	Vietcombank	Hà Nội	Handle part of Project deployments and technical support\nResearching and deploying integration solutions for Oracle and Redhat, and providing training to new team members.	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.466	leeanh1002@gmail.com	2026-03-17 14:34:14.466	\N
PHẠM BÁ THÀNH	\N	Male	Fresher System Engineer	Intern/Fresher	\N	\N	Inactive	\N	\N	Hanoi	pham.ba.thanh@mps-asia.com	+84 386313209	Số 12, ngách 3/18 Hoàng Đạo Thành, Kim Giang, Thanh Xuân, Hà Nội	Phạm Văn Hiến	+84 913043557	\N	8739432001	\N	\N	\N	\N	\N	Will be trained for Oracle and Redhat technology products, including servers, storage devices, and systems, and\nParticipate in technical support/healthcheck as needed	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.537	leeanh1002@gmail.com	2026-03-17 14:34:14.537	\N
BÙI ANH HOÀN	\N	Male	Junior System Engineer	Tier 1	\N	\N	Active	\N	\N	Hanoi	hoan.bui@mps-asia.com	+84 368538501	Tổ 18, Khu 2B, Hà Phong, TP. Hạ Long, Quảng Ninh	Phạm Thị Thơm	+84 911763220	2220078258	8759628193	\N	\N	3368538501	Vietcombank	Hà Nội	Will be trained for Oracle and Redhat technology products, including servers, storage devices, and systems, and\nParticipate in technical support/healthcheck as needed	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.55	leeanh1002@gmail.com	2026-03-17 14:34:14.55	\N
NGUYỄN THẾ CƯỜNG	\N	Male	Graphic Designer Intern 	Intern/Fresher	\N	\N	Inactive	\N	\N	Hanoi	pinaskt2003@gmail.com	+84 343879386	Số nhà 70, tổ dân cư số 4, Như Quỳnh, Văn Lâm, Hưng Yên	Đỗ Thị Hồng	+84 915161225	\N	\N	\N	\N	\N	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.56	leeanh1002@gmail.com	2026-03-17 14:34:14.56	\N
LÃ NGỌC ĐẠT	\N	Male	Fresher DBA	Intern/Fresher	\N	\N	Active	\N	\N	Hanoi	ngocdat.la@mps-asia.com	+84 942063876	Số 75, ngõ 129 Đ. Trương Định, Trương Định, Hai Bà Trưng, Hà Nội, Vietnam	Lã Văn Quyển	+84 369348042	\N	\N	\N	\N	\N	\N	\N	Will be trained in database management and assist DBAs with tasks\nParticipate in technical support/healthcheck as needed	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.947	leeanh1002@gmail.com	2026-03-17 14:34:14.947	\N
Nguyễn Mạnh Công	\N	Male	Fresher DBA	Intern/Fresher	\N	\N	Active	\N	\N	Hanoi	manhcong.nguyen@mps-asia.com	0815726231	12 Ng. 68 Đ. Cầu Giấy, Quan Hoa, Cầu Giấy, Hà Nội, Vietnam	Nguyễn Mạnh Tiến	0979536100	\N	8652194352	\N	\N	1500206127204	Agribank	\N	Will be trained in database management and assist DBAs with tasks\nParticipate in technical support/healthcheck as needed	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.958	leeanh1002@gmail.com	2026-03-17 14:34:14.958	\N
NGUYỄN THẾ ANH	\N	Male	AI Engineer	Intern/Fresher	\N	\N	Active	\N	\N	Hanoi	theanh.nguyen@mps-asia.com	0398789703	Ng. 135 P. Phương Mai, Phương Mai, Đống Đa, Hà Nội, Vietnam	Trương Thị Mỹ Hạnh	0328842396	\N	\N	\N	\N	\N	\N	\N	Receive training in AI technologies and tools like Appsheet, Google Sheets, and Locker Studio. Assist in researching, analyzing, and developing AI models to enhance company processes and product/service quality, customizing existing applications and providing technical support	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.969	leeanh1002@gmail.com	2026-03-17 14:34:14.969	\N
DUONG NGOC QUANG	\N	Male	Managing Director	M3	\N	\N	Active	\N	\N	Hanoi	admin@cp-invest.net	902225226	\N	Nguyễn Thị Thư	+84903227226	\N	\N	\N	\N	\N	\N	\N	Oversee all company operations and serve as the final decision-maker on all matters\nEnsure strategic alignment and operational efficiency across all departments	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.98	leeanh1002@gmail.com	2026-03-17 14:34:14.98	\N
NGUYỄN THỊ THƯ	\N	Female	Operation Manager	M1	\N	\N	Active	\N	\N	Hanoi	info@cp-invest.net	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	Lead HR and Admin Team, including task assignment, progress monitoring, and employee performance. \nEnsure the implementation of HR and administrative functions as per the Board of Directors' directives\nControl operational costs, and manage company assets, logistics	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.559	leeanh1002@gmail.com	2026-03-17 14:34:15.559	\N
DƯƠNG THỊ LUYÊN	\N	Female	Finance Manager	M1	\N	\N	Active	\N	\N	Hanoi	luyen.duong@cp-invest.net	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	Handle Company's accounting system to ensure accurate recording and compliance with accounting regulations\nPrepare and submit financial reports as required, manage the budget, and provide short-term financial planning and decision-making	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.573	leeanh1002@gmail.com	2026-03-17 14:34:15.573	\N
NGUYỄN THỊ HỒNG VÂN	\N	Female	Legal Representative	IC3	\N	\N	Active	\N	\N	Hanoi	van.nguyen@cp-invest.net	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.585	leeanh1002@gmail.com	2026-03-17 14:34:15.585	\N
DƯƠNG THUỲ LINH	\N	Male	Operation manager	M2	\N	\N	Active	\N	\N	Hanoi	linh.duong@cp-invest.net	123456	\N	Tuan	123456	000001	4	\N	\N	0001111	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.595	leeanh1002@gmail.com	2026-03-17 14:34:15.595	\N
NGUYỄN XUÂN TÚ	\N	Male	Nhân viên kỹ thuật	IC1	\N	\N	Active	\N	\N	Hanoi	support@cp-invest.net	0393853365	Kim Long Thượng, Hoàng Long, Phú Xuyên, Hà Nội, Việt Nam	Lê Thị Nhanh	0378366558	11111	8457308969	\N	\N	3344891067	Vietcombank	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.697	leeanh1002@gmail.com	2026-03-17 14:34:15.697	\N
DƯƠNG VĂN THẮNG	\N	Male	Sale	IC1	\N	\N	Active	\N	\N	Hanoi	thangcp20824@gmail.com	0345218980	230 Lạc Trung,P Vĩnh Tuy, TP Hà Nội	Dương Văn Khôi (Bố đẻ)	0974577331	001097033430	001097033430	\N	\N	1014377089	Vietcombank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.765	leeanh1002@gmail.com	2026-03-17 14:34:15.765	\N
NGUYỄN THÙY TRANG	\N	Female	Design	IC1	\N	\N	Active	\N	\N	Hanoi	trangcp20824@gmail.com	0812056366	Minh Khai, tt. Như Quỳnh, Văn Lâm, Hưng Yên, Vietnam	Nguyễn Văn Tùng (Bố)	0914635598	033304000426	033304000426	\N	\N	0812056366	MB Bank	Hà Nội	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.777	leeanh1002@gmail.com	2026-03-17 14:34:15.777	\N
HOÀNG TRỌNG HIẾU	\N	Male	Internship	IC1	\N	\N	Active	\N	\N	Hanoi	saleadmin@cp-invest.net	0868497113	Số 3 ngõ 36 Trần Điền, phường Định Công, Hà Nội	Hoàng Trọng Trường	0904087377	035206008522	035206008522	\N	\N	0868497113	MB Bank	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.787	leeanh1002@gmail.com	2026-03-17 14:34:15.787	\N
Lê Thảo Anh	\N	Female	Digital Marketing	IC1	\N	\N	Active	\N	\N	Hanoi	thaoanh.le@cp-invest.net	0353096353	Kim Bôi, Vạn Tín, Mỹ Đức, Hà Nội, Vietnam	Đào Thị Ngọc (Mẹ)	0918327320	001304029258	001304029258	\N	\N	80000325003	MSB bank	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.798	leeanh1002@gmail.com	2026-03-17 14:34:15.798	\N
Nguyễn Thu Thủy	\N	Female	HR Executive	Tier 1	\N	\N	Active	\N	\N	Hanoi	thuy.nguyen@cp-invest.net	0334770459	17 P. Giáp Nhị, Thịnh Liệt, Hoàng Mai, Hà Nội, Vietnam	Vũ Thị Nguyên	0377904623	001304012091	001304012091	\N	\N	0334770459	MB Bank	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.867	leeanh1002@gmail.com	2026-03-17 14:34:15.867	\N
LUKA NGO	\N	Male	Chief Sales Officer	Tier 3	\N	\N	Active	\N	\N	Hanoi	luka.ngo@mps-asia.com	+84 369457368	Mỹ Đình, Nam Từ Liêm, Hà Nội, Vietnam	Hà	+84 904 811 357	\N	\N	\N	\N	\N	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:15.879	leeanh1002@gmail.com	2026-03-17 14:34:15.879	\N
BUSINESS PRACTICE	\N	Male	Business Practice	Top-Level	\N	\N	Active	\N	\N	Hanoi	bp@mps-asia.com	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:14.57	leeanh1002@gmail.com	2026-03-17 14:34:14.57	\N
TRẦN THỊ DIỄM HƯƠNG	\\x454d504c4f5945455f496d616765732f68756f6e672e7472616e406d70732d617369612e636f6d2e504943545552452e3038333634392e706e67	Female	Operation Manager	Tier 3 	\N	\N	Active	\N	\N	Hanoi	huong.tran@mps-asia.com	+84 916167269	70 Quang Trung, Phan Bội Châu, Hồng Bàng, Hải Phòng, Việt Nam	Nguyễn Thúy Phượng - Số 70 Quang Trung, Hồng Bàng, Hải Phòng	+84 832461937	3122379116	8107067410	\N	\N	0071000684819	Vietcombank	HCM	Lead HR and Admin Team, including task assignment, progress monitoring, and employee performance. \nEnsure the implementation of HR and administrative functions as per the Board of Directors' directives\nControl operational costs, and manage company assets, logistics	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:11.364	leeanh1002@gmail.com	2026-03-17 14:34:11.364	\N
NGUYỄN NHẬT LOAN ANH	\N	Female	Appsheet Dev	IC1	\N	\N	Active	\N	SUPER ADMIN	HCMC	leeanh1002@gmail.com	0931093738	\N	Mẹ	HCM	000	8377988500	\N	\N	1047514502	\N	\N	\N	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	loananh.nguyen@cp-invest.net	2026-03-15 23:09:16.879	loananh.nguyen@cp-invest.net	2026-03-17 11:43:05.379	[2026-03-15T16:34:26.290Z] loananh.nguyen@cp-invest.net updated: direct_manager changed to "neo.duong@mps-asia.com"\n[2026-03-17T04:43:05.379Z] loananh.nguyen@cp-invest.net updated: email changed to "leeanh1002@gmail.com"
NEO DUONG	\\x454d504c4f5945455f496d616765732f6e656f2e64756f6e67406d70732d617369612e636f6d2e504943545552452e3038333633352e706e67	Male	Managing Director	M3	\N	\N	Active	\N	SUPER ADMIN	Hanoi	neo.duong@mps-asia.com	902225226	Đường Nguyễn Xiển, Đại Kim, Hà Nội, 100000, Vietnam	Nguyễn Thị Thư	+84903227226	\N	\N	\N	\N	\N	\N	\N	Oversee all company operations and serve as the final decision-maker on all matters\nEnsure strategic alignment and operational efficiency across all departments	\N	$2b$10$5KjUa1QaPhgyBNZ7Qx5.YuSHNv1VCNQ4lqHW2TtcCwvgt9D4UAflu	leeanh1002@gmail.com	2026-03-17 14:34:09.634	leeanh1002@gmail.com	2026-03-17 14:34:09.634	\N
\.


--
-- Data for Name: exception_rules; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.exception_rules (id, name, table_name, levels, positions, roles, exceptions) FROM stdin;
\.


--
-- Data for Name: expense; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.expense (expense_id, request, expense, description, employee, value_before_vat, vat_value, currency, exchange_rate, expense_type, cost_type, created_date, created_by, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: invoice; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.invoice (invoice_id, request, contract_id, my_company, invoice_type, counter_party, invoice_no, description, invoice_date, invoice_status, payment_method, value_before_vat, vat_value, currency, exchange_rate, attached_file, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: mtr; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.mtr (transaction_id, account, transaction_date, transaction_type, description, amount, exchange_rate, note, status, created_by, created_date, updated_by, updated_date, log, request) FROM stdin;
\.


--
-- Data for Name: my_company; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.my_company (my_company_id, company_shortname, company_fullname, logo, tax_code, website, address, country, created_by, created_date, updated_by, updated_date, log) FROM stdin;
1114	MM-MPS	MPS Myanmar	\N	\N	\N	Building (18), Room (03), MICT Park, Hlaing Township, Yangon Myanmar.	Myanmar	\N	2026-03-14 11:18:01.328206	\N	\N	\N
3c7ea08e	KH-MPS	MPS Cambodia	\N	\N	\N	02, 22 St 281, Phnom Penh, Cambodia	Cambodia	\N	2026-03-14 11:18:01.328206	\N	\N	\N
5ada18b0	THAI-MPS	MPS Thailand	\N	\N	\N	3656/35 Green Tower Building, Room No. 56, 11th Floor, Rama 4 Road, Khlong Tan, Khlong Toei, Bangkok , Thailand 10110	Thailand	\N	2026-03-14 11:18:01.328206	\N	\N	\N
1112	SG-LDI	LDI Singapore	\N	\N	\N	25 Kovan Rd, #05 22, Singapore 545024	Singapore	\N	2026-03-14 11:18:01.328206	\N	\N	\N
1305	SG-MPS	MPS Singapore	\N	\N	\N	36 Mount Vernon Road #02-19, Bartley Ridge Singapore	Singapore	\N	2026-03-14 11:18:01.328206	\N	\N	\N
7032cc61	VN-CP	CP Vietnam	\N	\N	\N	\N	Vietnam	\N	2026-03-14 11:18:01.328206	\N	\N	\N
7032cc62	TH-CP	CP Thailand	\N	\N	\N	\N	Thailand	\N	2026-03-14 11:18:01.328206	\N	\N	\N
1113	VN-MPS	MPS Vietnam	\\x646174613a696d6167652f6a7065673b6261736536342c2f396a2f34414151536b5a4a5267414241514141415141424141442f3467485953554e445831425354305a4a544555414151454141414849414141414141517741414274626e5279556b64434946685a576941483441414241414541414141414141426859334e77414141414141414141414141414141414141414141414141414141414141414141414141415141413974594141514141414144544c5141414141414141414141414141414141414141414141414141414141414141414141414141414141414141414141414141414141414141414141414141414141414141416c6b5a584e6a41414141384141414143527957466c6141414142464141414142526e57466c61414141424b4141414142526957466c614141414250414141414252336448423041414142554141414142527956464a44414141425a4141414143686e56464a44414141425a4141414143686956464a44414141425a4141414143686a63484a30414141426a414141414478746248566a4141414141414141414145414141414d5a57355655774141414167414141416341484d415567424841454a5957566f6741414141414141416236494141446a31414141446b46685a5769414141414141414142696d5141417434554141426a6157466c6149414141414141414143536741414150684141417473395957566f6741414141414141413974594141514141414144544c584268636d45414141414141415141414141435a6d594141504b6e4141414e5751414145394141414170624141414141414141414142746248566a4141414141414141414145414141414d5a5735565577414141434141414141634145634162774276414763416241426c414341415351427541474d414c674167414449414d4141784144622f327742444141674742676347425167484277634a4351674b4442514e4441734c44426b534577385548526f6648683061484277674a43346e49434973497877634b4463704c4441784e44513048796335505467795043347a4e444c2f3277424441516b4a4351774c4442674e44526779495277684d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a49794d6a4c2f7741415243414242414c41444153494141684542417845422f3851414777414241414d424151454241414141414141414141414141415547427751434177482f784142434541414241774d424177554d42676f44414141414141414241414944424155524267635349524d784e6b477846425a52556c566863584f426b705052467a56796f624c4249694d7a516c4e306b634c683842565559762f4541426b4241414944415141414141414141414141414141414141414341514d4542662f454144555241414943415149444251594343774141414141414141454341414d5242424d53495445554d6b46536351557a5559475277534e684653496b4e445643553647783066442f3267414d41774541416845444551412f414e2f524644567571374c627179536b717131736338654e3575363434794d2b447a706c526e4f46475a444d46356b795a52524e76314e5a377256647a55646179575967754463455a4139495573686b5a446868694373474751595246346d6d6a7034487a54504449324e4c6e4f504d414576575450614b76642f476e664b4c506364386c4c5736353064327075364b4b59537862786276414563666172477173515a5a53506c4546697363417a72526364797574466149477a313034686a633764446943655073555633373664386f733978337951744e6a444b7154386f4778464f435a595556653739394f2b5557653437354a33373664386f733978337954646e7538702b686b6274666d45734b4b415a7254547a7a67584b4d656c7048354b5a7071716e7249524e54544d6c6a504d356a736849315470336752475631626f5a396b52526c64714b30573651783164664448494f646d396b6a324251717378776f7a4a4c41637a4a4e46582b2f6654766c4a6e754f2b532f4f2f6654766c466e754f2b5373375064355439496d375835684c4369674736323036343446795a37577548354b576f726a5233474c6c4b4f706a6e614f6373646e4356717245475755694d485675686e5369497134304c4539626a4f744b3865467a50774e57324c464e61394e7137376250774e5855396c652b507039784d57753932505765727651546150314a547a3078647965477a51754a3578316772594c645852584b3377566b427a484d774f486d38495546713678693961637847304770703269534939664e78487448594657746d31384d5530746d6e647765532b4548715057507a55322f74576e3350356c362b6e2f41483368582b4462776542365453315174704e39376e70493752412f39624d4e2b6248557a7148742f4a58577572497266517a566337735277734c6e465a4261715762574f7233537a676d4e7a2b566c387a427a447343713046514c47352b36762b592b716334466139544f5376734a742b6d4b47347a62776d713544757450557a48442b764f744232613947486576643242634f31427257576d3374614147746c494148554d4c753261394748657664324261645261626448786e784d7071514a714f456643664c616230666739654f77714230547053325836317a3146613255765a4c7544636675384d42543230336f2f4236386468586e5a683952565838782f6145694f7961486955344f5a4c4b47314f4748684f76364f4e502b4a552f4654364f4e502b4a552f46567452596531332b637a5673566555536c56327a697a64787a4f707a55527974595331786b794d3436786856585a37587a307570325559656552714135726d5a345a414a422b356131556e464c4d54346a757859316f675a31725259385a2f34584c6f61613137614c52596334482b356c75526137554b444531545531644c62744f567456436353736a77302b416e686e37316c2b6a745077366c7564514b3257546b3432623774302f704f4a5068577358693369363269716f6964336c6f793048774871575455453933304a64335356464553783433484232513251655a7958516e4e4c705763504a31492f45566d3773765830635744784b6e34762b452b6a6a542f41496c5438582f432b5646744a7331526756445a365a783466704e33682f554b78304e37746479774b4f75676c63654f34486a65393038566e7366575639346b533156303739304356392b7a657775595130564c54314553357839796f31686257326a576a61656a3557586b357a464947416e655a6e4279507657304c6e7071436c6f33795070344752766c63585063427863664f564e577564565a62503173794830796b677279784f684552594a71685970725870745866625a2b427132745970726270745866625a2b4271366e737233783950754a6931337578367a6149663245663252324c4939595775585465706f3768525a5a464b2f6c6f694f5a7277654c663936697463682f59522f5a485975473832536a7674474b57736134734474344f59634f423878576253616a5a737965683679362b7263544136796a61317663393130726270365559704b6c33362f64504d386675487a5a796659465974445749576578746c6c5a69717173535345383448376f2f33777273742b6c4c626237664c51744573314e493973685a4d344f4163446b4563504d70774441774531756f586132612b6d5a4664523439782b754a51747158315a512b7564324c73326139474865766432426365314c36736f50584f374632624e656a44765875374172322f6834395a5550336f2b6b2b5730336f2f4236386468584a732f5a55536154754c6153546b3667796e6b33597a6832364d4c72326d39483450586a734b38374d50714b712f6d5037517042786f4d2f6e49505056664b525272746f494a486338764477524e5835336474422f363033776d72546b564862522f5458365333733538356d58546a583178696454795254735938454f7747737950537072526d6935724e5566386863484d37703353316b54446e634235795434665172756956396137495555425166684a58544b47346953542b634c784a46484e47364f566a5873634d4672686b48324b50314457564e76734e58563059426e695a764e33686b6566683646534e4236676d724c35574f756c63587979786a6b2b56646763447a41637739415356365a6e72613065455a376c567768385a61363352646772736c3141794a784f643645376e5a77566472646c314f34463142635a493363634e6d5948412b3059782f51712b64305166786f2f65432f65364950343066764254587174516e645977616970756f6d59757457754e50744c344b6d536f685941635279386f33412f77444c7550334b5830727231397a7257573635784e6a6e66776a6c5a77446a34434f6f71367671365a6a4335395245316f4753533863466973546d314f7432766f2b4c58316d574676574e376e57326b6a566f77735541676452796d617a4e444c77486b66436267694975524e384b6a337a51456c33766b39784665324d536c703344486e47414234664d727769747075656b3853484269575672594d4e504c47376b6257382b4141765349716f38496949684b2f71765462745355745043327045484a504c736c756335432b326d4c45375431714e473663544579462b3847343538664a54534b336666623273386f6d327648782b4d673955616664714b335230725a78435753622b385735366c3530727035326e4b43576d645543597953622b38473478777770354562373765316e6c4462586a342f474552465648684552454a356578736a484d65304f61345949504d51715063646d564455564470614b726b70673435354e7a64356f39484d65315870466256665a53636f635374366b7337776d62485a64503158596644507a54364c702f4b7266686e35725355576a3949616a7a66324571374a56384a6d343258536e672b3744486d6a4a2f4e5750542b697264595a753651353952564159456b6e414e3941566c524a5a726237463457626c47585431716367516949737376684552454952455243455245516845524549524552434552455168455245495245524345524551684552454952455243662f396b3d	\N	https://www.mps-asia.com/	T?ng 2, Tòa nhà s? 133 Thái Hà, Ph??ng Trung Li?t,  Qu?n ??ng ?a, TP. Hà N?i	Vietnam	\N	2026-03-14 11:18:01.328206	\N	\N	\N
\.


--
-- Data for Name: my_product_and_service; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.my_product_and_service (id, psid, ps_name, type, vendor, sale_credit, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: operation_program; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.operation_program (oper_id, expense_code, expense_name, expense_type, description, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: oppotunity; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.oppotunity (project_id, project_name, enduser, estimated_revenue, currency, exchange_rate, status, stage, sources, close_date, sale_lead, created_by, create_date, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: payment; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.payment (payment_id, request, contractspood, my_company, payment_type, counter_party, company, employee, payment_description, payment_period, due_date, value, currency, exchange_rate, payment_method, bank_info, payment_status, payment_date, transaction_id, payment_request, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: permission_exceptions; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.permission_exceptions (id, permission_id, email, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: permission_levels; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.permission_levels (id, permission_id, level, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: permission_positions; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.permission_positions (id, permission_id, "position", created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: permission_roles; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.permission_roles (id, permission_id, role, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: policy_and_program; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.policy_and_program (policy_id, policy_type, policy_name, description, procedure_file, procedure_link, tier1_approval, tier2_approval, tier3_approval, approval_level, policy_lead, sr_owner, elements, created_by, created_date, updated_by, updated_date, log) FROM stdin;
fda7fc1e-bd9a-4333-be95-040e85a5324a	Procurement	Procurement	\N	\N	https://docs.google.com/presentation/d/1tjbakoa4SZqszaJBzugaxLFVL5qesjnQ/edit?pli=1#slide=id.p9	tung.cao@mps-asia.com	dinh.van.dung@mps-asia.com	huyen.do@mps-asia.com	Tier 2	nhung.bui@mps-asia.com	ngan.do@mps-asia.com	\N	loananh.nguyen@cp-invest.net	2026-03-15 23:16:07.4	loananh.nguyen@cp-invest.net	2026-03-15 23:34:47.789	[2026-03-15T16:16:07.400Z] Created by loananh.nguyen@cp-invest.net\n\n[2026-03-15T16:34:47.789Z] loananh.nguyen@cp-invest.net updated: tier1_approval changed to "tung.cao@mps-asia.com", tier2_approval changed to "dinh.van.dung@mps-asia.com", tier3_approval changed to "huyen.do@mps-asia.com"
ab1ac29d-9aa1-4b2e-943b-37c2f3486f62	Finance	Payment	Payment request\n	\N	https://docs.google.com/presentation/d/1jEcIHIFVQs8IyiNUKa6dXqY-aS0ok-_e/edit#slide=id.g2649a6395bd_0_0	Direct Manager	huyen.luu@mps-asia.com	neo.duong@mps-asia.com	Tier 3	huyen.luu@mps-asia.com	tuanh.ha@mps-asia.com	\N	loananh.nguyen@cp-invest.net	2026-03-16 12:24:47.285	loananh.nguyen@cp-invest.net	2026-03-16 12:24:47.285	[2026-03-16T05:24:47.285Z] Created by loananh.nguyen@cp-invest.net\n
648c28d4-0066-4893-bf77-89e3500aac66	Operation	Welfare	Chế độ phúc lợi Hiếu, Hỷ, Ốm Đau, Ngày lễ và một số phúc lợi khác dành cho CBNV\n	\N	https://docs.google.com/presentation/d/1tjbakoa4SZqszaJBzugaxLFVL5qesjnQ/edit#slide=id.g2a9d52f7096_0_415	Direct Manager	huong.tran@mps-asia.com	neo.duong@mps-asia.com	Tier 3	huong.tran@mps-asia.com	admin_hn@mps-asia.com	\N	loananh.nguyen@cp-invest.net	2026-03-16 11:51:57.605	loananh.nguyen@cp-invest.net	2026-03-16 17:14:04.43	[2026-03-16T04:51:57.605Z] Created by loananh.nguyen@cp-invest.net\n\n[2026-03-16T10:14:04.430Z] loananh.nguyen@cp-invest.net updated: tier1_approval changed to "Direct Manager"
5212642f-68df-4ab6-8622-8b78b7f83925	Finance	Payment	\N	\N	\N	Direct Manager	ngan.do@mps-asia.com	anh.dong@mps-asia.com	\N	nhung.bui@mps-asia.com	tung.cao@mps-asia.com	\N	admin@cp-invest.net	2026-05-30 10:41:54.796703	admin@cp-invest.net	\N	\N
\.


--
-- Data for Name: project; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.project (project_id, fy_recognized, note, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Data for Name: request; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.request (request_id, request_type, sr_creater, requester, description, tier_1_approval, tier_1_status, tier_1_update_date, tier_2_approval, tier_2_status, tier_2_update_date, tier_3_approval, tier_3_status, tier_3_update_date, sr_start_date, policy_lead, sr_owner, sr_status, sr_created_date, sr_close_date, process_status, process_start_date, process_end_date, approval_level, created_by, created_date, updated_by, updated_date, log) FROM stdin;
0ac64e6d-7bcc-45d8-84e6-348428889c60	fda7fc1e-bd9a-4333-be95-040e85a5324a	linh.thuy@mps-asia.com	linh.thuy@mps-asia.com	This is a test request created by automatic debug script	tung.cao@mps-asia.com	Not start yet	\N	dinh.van.dung@mps-asia.com	Not start yet	\N	huyen.do@mps-asia.com	Not start yet	\N	\N	nhung.bui@mps-asia.com	ngan.do@mps-asia.com	Open	\N	\N	\N	\N	\N	\N	linh.thuy@mps-asia.com	2026-05-28 06:58:59.842583	linh.thuy@mps-asia.com	\N	\N
3f171ebf-f321-4745-b64f-1b820bf3ebd4	648c28d4-0066-4893-bf77-89e3500aac66	leeanh1002@gmail.com	leeanh1002@gmail.com	TÉÉTDFADFADF	\N	Not start yet	\N	huong.tran@mps-asia.com	Not start yet	\N	neo.duong@mps-asia.com	Not start yet	\N	\N	huong.tran@mps-asia.com	admin_hn@mps-asia.com	Draft	\N	\N	Not start yet	\N	\N	Tier 3	leeanh1002@gmail.com	2026-05-28 07:11:12.001399	leeanh1002@gmail.com	\N	\N
4cfb456e-73d8-4004-9876-622321d7dc85	fda7fc1e-bd9a-4333-be95-040e85a5324a	huong.tran@mps-asia.com	huong.tran@mps-asia.com	SEED DATA FOR TESTING Change SR Owner Button (Huong Tran)	tung.cao@mps-asia.com	Approved	\N	\N	Not start yet	\N	\N	Not start yet	\N	\N	huong.tran@mps-asia.com	neo.duong@mps-asia.com	Submitted	\N	\N	Not start yet	\N	\N	\N	huong.tran@mps-asia.com	2026-05-28 07:27:52.806531	huong.tran@mps-asia.com	\N	\N
98c97f16-256b-4e12-8a30-1e347e6b15f7	ab1ac29d-9aa1-4b2e-943b-37c2f3486f62	leeanh1002@gmail.com	leeanh1002@gmail.com	fdsffsdfádf	\N	Not start yet	\N	huyen.luu@mps-asia.com	Not start yet	\N	neo.duong@mps-asia.com	Not start yet	\N	\N	huyen.luu@mps-asia.com	tuanh.ha@mps-asia.com	Draft	\N	\N	Not start yet	\N	\N	Tier 3	leeanh1002@gmail.com	2026-05-30 04:02:56.280155	leeanh1002@gmail.com	\N	\N
\.


--
-- Data for Name: service; Type: TABLE DATA; Schema: public; Owner: crc_user
--

COPY public.service (service_id, request, service_type, service_name, status, start_date, end_date, note, fy, created_by, created_date, updated_by, updated_date, log) FROM stdin;
\.


--
-- Name: action_rules_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.action_rules_id_seq', 37, true);


--
-- Name: column_permissions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.column_permissions_id_seq', 2, true);


--
-- Name: customize_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.customize_id_seq', 1, true);


--
-- Name: exception_rules_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.exception_rules_id_seq', 1, false);


--
-- Name: my_product_and_service_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.my_product_and_service_id_seq', 1, false);


--
-- Name: permission_exceptions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.permission_exceptions_id_seq', 1, false);


--
-- Name: permission_levels_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.permission_levels_id_seq', 1, false);


--
-- Name: permission_positions_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.permission_positions_id_seq', 1, false);


--
-- Name: permission_roles_id_seq; Type: SEQUENCE SET; Schema: public; Owner: crc_user
--

SELECT pg_catalog.setval('public.permission_roles_id_seq', 1, false);


--
-- Name: account account_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (account_id);


--
-- Name: action_rules action_rules_action_id_key; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.action_rules
    ADD CONSTRAINT action_rules_action_id_key UNIQUE (action_id);


--
-- Name: action_rules action_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.action_rules
    ADD CONSTRAINT action_rules_pkey PRIMARY KEY (id);


--
-- Name: asset asset_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.asset
    ADD CONSTRAINT asset_pkey PRIMARY KEY (office_asset_id);


--
-- Name: column_permissions column_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.column_permissions
    ADD CONSTRAINT column_permissions_pkey PRIMARY KEY (id);


--
-- Name: company company_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.company
    ADD CONSTRAINT company_pkey PRIMARY KEY (company_id);


--
-- Name: contact contact_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.contact
    ADD CONSTRAINT contact_pkey PRIMARY KEY (contact_id);


--
-- Name: contract contract_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.contract
    ADD CONSTRAINT contract_pkey PRIMARY KEY (contract_id);


--
-- Name: customize customize_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.customize
    ADD CONSTRAINT customize_pkey PRIMARY KEY (id);


--
-- Name: customize customize_setting_name_key; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.customize
    ADD CONSTRAINT customize_setting_name_key UNIQUE (setting_name);


--
-- Name: department department_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_pkey PRIMARY KEY (department_id);


--
-- Name: employee employee_email_key; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_email_key UNIQUE (email);


--
-- Name: employee employee_email_unique; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_email_unique UNIQUE (email);


--
-- Name: employee employee_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_pkey PRIMARY KEY (email);


--
-- Name: exception_rules exception_rules_name_key; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.exception_rules
    ADD CONSTRAINT exception_rules_name_key UNIQUE (name);


--
-- Name: exception_rules exception_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.exception_rules
    ADD CONSTRAINT exception_rules_pkey PRIMARY KEY (id);


--
-- Name: expense expense_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.expense
    ADD CONSTRAINT expense_pkey PRIMARY KEY (expense_id);


--
-- Name: invoice invoice_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.invoice
    ADD CONSTRAINT invoice_pkey PRIMARY KEY (invoice_id);


--
-- Name: mtr mtr_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.mtr
    ADD CONSTRAINT mtr_pkey PRIMARY KEY (transaction_id);


--
-- Name: my_company my_company_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.my_company
    ADD CONSTRAINT my_company_pkey PRIMARY KEY (my_company_id);


--
-- Name: my_product_and_service my_product_and_service_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.my_product_and_service
    ADD CONSTRAINT my_product_and_service_pkey PRIMARY KEY (id);


--
-- Name: operation_program operation_program_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.operation_program
    ADD CONSTRAINT operation_program_pkey PRIMARY KEY (oper_id);


--
-- Name: oppotunity oppotunity_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.oppotunity
    ADD CONSTRAINT oppotunity_pkey PRIMARY KEY (project_id);


--
-- Name: payment payment_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.payment
    ADD CONSTRAINT payment_pkey PRIMARY KEY (payment_id);


--
-- Name: permission_exceptions permission_exceptions_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_exceptions
    ADD CONSTRAINT permission_exceptions_pkey PRIMARY KEY (id);


--
-- Name: permission_levels permission_levels_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_levels
    ADD CONSTRAINT permission_levels_pkey PRIMARY KEY (id);


--
-- Name: permission_positions permission_positions_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_positions
    ADD CONSTRAINT permission_positions_pkey PRIMARY KEY (id);


--
-- Name: permission_roles permission_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_roles
    ADD CONSTRAINT permission_roles_pkey PRIMARY KEY (id);


--
-- Name: policy_and_program policy_and_program_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.policy_and_program
    ADD CONSTRAINT policy_and_program_pkey PRIMARY KEY (policy_id);


--
-- Name: project project_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.project
    ADD CONSTRAINT project_pkey PRIMARY KEY (project_id);


--
-- Name: comment request_detail_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.comment
    ADD CONSTRAINT request_detail_pkey PRIMARY KEY (comment_id);


--
-- Name: request request_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.request
    ADD CONSTRAINT request_pkey PRIMARY KEY (request_id);


--
-- Name: service service_pkey; Type: CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.service
    ADD CONSTRAINT service_pkey PRIMARY KEY (service_id);


--
-- Name: idx_comment_request; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_comment_request ON public.comment USING btree (request);


--
-- Name: idx_contract_owner; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_contract_owner ON public.contract USING btree (contract_owner);


--
-- Name: idx_contract_request; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_contract_request ON public.contract USING btree (request);


--
-- Name: idx_department_company; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_department_company ON public.department USING btree (company_id);


--
-- Name: idx_employee_company; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_employee_company ON public.employee USING btree (company_id);


--
-- Name: idx_employee_department; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_employee_department ON public.employee USING btree (department_id);


--
-- Name: idx_expense_employee; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_expense_employee ON public.expense USING btree (employee);


--
-- Name: idx_expense_request; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_expense_request ON public.expense USING btree (request);


--
-- Name: idx_invoice_request; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_invoice_request ON public.invoice USING btree (request);


--
-- Name: idx_mtr_account; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_mtr_account ON public.mtr USING btree (account);


--
-- Name: idx_mtr_request; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_mtr_request ON public.mtr USING btree (request);


--
-- Name: idx_payment_employee; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_payment_employee ON public.payment USING btree (employee);


--
-- Name: idx_payment_request; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_payment_request ON public.payment USING btree (request);

CREATE INDEX idx_payment_payment_request ON public.payment USING btree (payment_request);

CREATE INDEX idx_invoice_invoice_request ON public.invoice USING btree (invoice_request);


--
-- Name: idx_request_owner; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_request_owner ON public.request USING btree (sr_owner);


--
-- Name: idx_request_requester; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_request_requester ON public.request USING btree (requester);


--
-- Name: idx_request_type; Type: INDEX; Schema: public; Owner: crc_user
--

CREATE INDEX idx_request_type ON public.request USING btree (request_type);


--
-- Name: contact contact_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.contact
    ADD CONSTRAINT contact_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.company(company_id);


--
-- Name: department department_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.department
    ADD CONSTRAINT department_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.my_company(my_company_id);


--
-- Name: employee employee_company_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.my_company(my_company_id);


--
-- Name: employee employee_department_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_department_id_fkey FOREIGN KEY (department_id) REFERENCES public.department(department_id);


--
-- Name: employee employee_direct_manager_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.employee
    ADD CONSTRAINT employee_direct_manager_fkey FOREIGN KEY (direct_manager) REFERENCES public.employee(email) ON DELETE SET NULL;


--
-- Name: permission_exceptions permission_exceptions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_exceptions
    ADD CONSTRAINT permission_exceptions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.column_permissions(id) ON DELETE CASCADE;


--
-- Name: permission_levels permission_levels_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_levels
    ADD CONSTRAINT permission_levels_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.column_permissions(id) ON DELETE CASCADE;


--
-- Name: permission_positions permission_positions_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_positions
    ADD CONSTRAINT permission_positions_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.column_permissions(id) ON DELETE CASCADE;


--
-- Name: permission_roles permission_roles_permission_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: crc_user
--

ALTER TABLE ONLY public.permission_roles
    ADD CONSTRAINT permission_roles_permission_id_fkey FOREIGN KEY (permission_id) REFERENCES public.column_permissions(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--

\unrestrict vs8VnUh7qYJlPLePYoJW4YLJK2RzEcEMphth9PWJdalHdaXMqvLk74I086x0djz

