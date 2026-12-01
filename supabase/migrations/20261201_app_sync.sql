-- Nightly read-only copy of the other Akshaya Velli apps into the hub.
-- Phone numbers are stored only as md5 of their last 10 digits (matchable to JewelMate Mobile No).
create extension if not exists dblink with schema extensions;
create extension if not exists pg_cron;

create schema if not exists sync;
create schema if not exists hr;
create schema if not exists calls;
create schema if not exists mkt;
create schema if not exists expense;
revoke all on schema sync, hr, calls, mkt, expense from public, anon, authenticated;

create table sync.sources (
  name text primary key,
  project_ref text not null,
  region text not null,
  secret_name text not null,          -- vault secret holding the hub_reader password
  enabled boolean not null default true,
  note text,
  host_ok text                        -- connection host that last worked
);

create table sync.tables (
  id serial primary key,
  source text not null references sync.sources(name),
  dest text not null unique,
  src_sql text not null,
  coldefs text not null,
  enabled boolean not null default true
);

create table sync.runs (
  id bigserial primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  source text, dest text,
  rows_copied int,
  ok boolean,
  error text
);
create index on sync.runs (dest, started_at desc);

insert into sync.sources (name,project_ref,region,secret_name,enabled,note) values
 ('hr','vemcxalovmaujgrthwcb','ap-south-1','src_hr',true,'HR portal'),
 ('calls','bxqklkqilqejiorfipim','ap-southeast-1','src_calls',true,'Phone tracker'),
 ('mkt','eduhvrjgibwydgdlzrig','ap-northeast-1','src_mkt',true,'Marketing calendar'),
 ('expense','okptdjtoveqryrklnyoa','ap-south-1','src_expense',false,'pettycash: no tables yet');

-- finds a working connection string for a source (pooler hosts differ by project)
create or replace function sync.conn(src text) returns text
language plpgsql security definer set search_path = '' as $$
declare s record; pw text; h text; c text; hosts text[];
begin
  select * into s from sync.sources where name = src;
  select ds.decrypted_secret into pw from vault.decrypted_secrets ds where ds.name = s.secret_name;
  if pw is null then raise exception 'no read-only login saved for % yet', src; end if;
  hosts := array_remove(array[s.host_ok,
             'aws-0-'||s.region||'.pooler.supabase.com',
             'aws-1-'||s.region||'.pooler.supabase.com',
             'db.'||s.project_ref||'.supabase.co'], null);
  foreach h in array hosts loop
    c := format('host=%s port=5432 dbname=postgres sslmode=require connect_timeout=10 user=%s password=%s',
                h, case when h like 'db.%' then 'hub_reader' else 'hub_reader.'||s.project_ref end, pw);
    begin
      perform * from extensions.dblink(c, 'select 1') as t(x int);
      update sync.sources set host_ok = h where name = src;
      return c;
    exception when others then null;
    end;
  end loop;
  raise exception 'could not connect to % app database on any host', src;
end $$;
revoke all on function sync.conn(text) from public, anon, authenticated;

insert into sync.tables (source,dest,src_sql,coldefs) values
('hr','hr.branches','select id,name,town,division,business_type,created_at from public.branches',
 'id uuid, name text, town text, division text, business_type text, created_at timestamptz'),
('hr','hr.employees','select id,candidate_id,name,md5(right(regexp_replace(coalesce(mobile,''''),''\D'','''',''g''),10)),source,created_at from public.employees',
 'id uuid, candidate_id uuid, name text, mobile_hash text, source text, created_at timestamptz'),
('hr','hr.employments','select id,employee_id,employee_code,joined_on,left_on,exit_type,exit_reason,rehire,created_at from public.employments',
 'id uuid, employee_id uuid, employee_code text, joined_on date, left_on date, exit_type text, exit_reason text, rehire text, created_at timestamptz'),
('hr','hr.employee_positions','select id,employment_id,branch_id,designation,basic,allowances,from_date,to_date,change_type from public.employee_positions',
 'id bigint, employment_id uuid, branch_id uuid, designation text, basic numeric, allowances numeric, from_date date, to_date date, change_type text'),
('hr','hr.candidates','select id,source,source_channel,posts::text,branch_id,received_at,pipeline_status,calling_status,first_call_at,interview_at,interview_attendance,interview_status,designation,expected_joining_date,joining_status,actual_joining_date,employment_status,rejection_reason,offer_response,manpower_request_id,created_at from public.candidates',
 'id uuid, source text, source_channel text, posts text, branch_id uuid, received_at timestamptz, pipeline_status text, calling_status text, first_call_at timestamptz, interview_at timestamptz, interview_attendance text, interview_status text, designation text, expected_joining_date date, joining_status text, actual_joining_date date, employment_status text, rejection_reason text, offer_response text, manpower_request_id uuid, created_at timestamptz'),
('hr','hr.applications','select id,candidate_id,post,branch_id,submitted_at,source_channel from public.applications',
 'id uuid, candidate_id uuid, post text, branch_id uuid, submitted_at timestamptz, source_channel text'),
('hr','hr.job_openings','select id,branch_id,post,opened_at,closes_on,salary_min,salary_max,closed_at from public.job_openings',
 'id uuid, branch_id uuid, post text, opened_at timestamptz, closes_on date, salary_min int, salary_max int, closed_at timestamptz'),
('hr','hr.manpower_requests','select id,branch_id,post,kind,headcount,hired,needed_by,status,created_at,approved_at,start_date,end_date from public.manpower_requests',
 'id uuid, branch_id uuid, post text, kind text, headcount int, hired int, needed_by date, status text, created_at timestamptz, approved_at timestamptz, start_date date, end_date date'),
('hr','hr.staff_exits','select id,employment_id,status,kind,reason_given,informed_on,last_day,interview_status,rehire,created_at from public.staff_exits',
 'id uuid, employment_id uuid, status text, kind text, reason_given text, informed_on date, last_day date, interview_status text, rehire text, created_at timestamptz'),
('calls','calls.firms','select id,name,active from public.firms',
 'id int, name text, active boolean'),
('calls','calls.agents','select id,md5(right(regexp_replace(coalesce(phone,''''),''\D'','''',''g''),10)),name,department,location,firm_id,role from public.agents',
 'id int, phone_hash text, name text, department text, location text, firm_id int, role text'),
('calls','calls.devices','select id,md5(right(regexp_replace(coalesce(agent_phone,''''),''\D'','''',''g''),10)),agent_id,label,status,last_seen,app_version,firm_id from public.devices',
 'id int, agent_phone_hash text, agent_id int, label text, status text, last_seen timestamp, app_version text, firm_id int'),
('calls','calls.call_logs','select id,md5(right(regexp_replace(coalesce(agent_phone,''''),''\D'','''',''g''),10)),md5(right(regexp_replace(coalesce(target_number,''''),''\D'','''',''g''),10)),call_type,call_status,duration_secs,call_time,device_id,firm_id,(coalesce(contact_name,'''')<>''''),channel from public.call_logs',
 'id int, agent_phone_hash text, target_hash text, call_type text, call_status text, duration_secs int, call_time timestamp, device_id int, firm_id int, saved_contact boolean, channel text'),
('mkt','mkt.stores','select id,code,name_en,city,opened_on,is_active from public.stores',
 'id uuid, code text, name_en text, city text, opened_on date, is_active boolean'),
('mkt','mkt.campaigns','select id,title,objective,start_date,end_date,status,planned_budget,channels::text,target_metric,is_historical,created_at from public.campaigns',
 'id uuid, title text, objective text, start_date date, end_date date, status text, planned_budget numeric, channels text, target_metric text, is_historical boolean, created_at timestamptz'),
('mkt','mkt.campaign_stores','select campaign_id,store_id,allocated_budget from public.campaign_stores',
 'campaign_id uuid, store_id uuid, allocated_budget numeric'),
('mkt','mkt.event_reports','select id,campaign_id,store_id,report_date,footfall,invoice_count,gross_revenue,units_sold,actual_spend,roi,weight_sold_g,scheme_count,scheme_amount,new_customers,returning_customers,exchange_bills,exchange_amount,ticket_size,walk_in_conversion_pct,offer_id from public.event_reports',
 'id uuid, campaign_id uuid, store_id uuid, report_date date, footfall int, invoice_count int, gross_revenue numeric, units_sold int, actual_spend numeric, roi numeric, weight_sold_g numeric, scheme_count int, scheme_amount numeric, new_customers int, returning_customers int, exchange_bills int, exchange_amount numeric, ticket_size numeric, walk_in_conversion_pct numeric, offer_id uuid'),
('mkt','mkt.marketing_visits','select id,store_id,area_id,visited_on,status::text,activity::text,skip_reason,amount_schemes,weight_schemes,campaign_id,offer_id from public.marketing_visits',
 'id uuid, store_id uuid, area_id uuid, visited_on date, status text, activity text, skip_reason text, amount_schemes int, weight_schemes int, campaign_id uuid, offer_id uuid'),
('mkt','mkt.marketing_leads','select id,store_id,visit_id,captured_on,md5(right(regexp_replace(coalesce(phone,''''),''\D'','''',''g''),10)),area_id,profession,stage::text,converted_on,converted_amount from public.marketing_leads',
 'id uuid, store_id uuid, visit_id uuid, captured_on date, phone_hash text, area_id uuid, profession text, stage text, converted_on date, converted_amount numeric');

do $$ declare t record; begin
  for t in select * from sync.tables loop
    execute format('create table if not exists %s (%s)', t.dest, t.coldefs);
  end loop;
end $$;

create or replace function sync.run(only_source text default null)
returns table(dest text, ok boolean, rows_copied int, error text)
language plpgsql security definer set search_path = '' as $$
declare s record; t record; conn text; err text; n int; rid bigint; first_id bigint;
begin
  select coalesce(max(id),0) into first_id from sync.runs;
  for s in select * from sync.sources where enabled and (only_source is null or name = only_source) loop
    conn := null; err := null;
    begin conn := sync.conn(s.name); exception when others then err := sqlerrm; end;
    for t in select * from sync.tables where source = s.name and enabled order by id loop
      insert into sync.runs(source,dest) values (s.name,t.dest) returning id into rid;
      begin
        if conn is null then raise exception '%', err; end if;
        drop table if exists pg_temp._stage;
        execute format('create temp table _stage as select * from extensions.dblink(%L,%L) as t(%s)', conn, t.src_sql, t.coldefs);
        execute format('truncate %s', t.dest);
        execute format('insert into %s select * from pg_temp._stage', t.dest);
        get diagnostics n = row_count;
        update sync.runs set finished_at=clock_timestamp(), ok=true, rows_copied=n where id=rid;
      exception when others then
        -- the old copy is kept: the truncate above rolls back with this block
        update sync.runs set finished_at=clock_timestamp(), ok=false, error=left(sqlerrm,500) where id=rid;
      end;
    end loop;
  end loop;
  return query select r.dest, r.ok, r.rows_copied, r.error from sync.runs r where r.id > first_id order by r.id;
end $$;
revoke all on function sync.run(text) from public, anon, authenticated;

create or replace view sync.latest as
select distinct on (r.dest) r.dest, r.source, r.started_at, r.ok, r.rows_copied, r.error,
  (select max(r2.started_at) from sync.runs r2 where r2.dest = r.dest and r2.ok) as last_good
from sync.runs r order by r.dest, r.started_at desc;

-- nightly at 2:00 AM IST (20:30 UTC)
select cron.schedule('nightly-app-sync', '30 20 * * *', $$select sync.run()$$);
