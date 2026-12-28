create table if not exists accounts (
  id text primary key,
  email text not null unique,
  password_hash text not null,
  first_name text not null,
  last_name text not null,
  phone text not null default '',
  phone_country text not null default '+1',
  address text not null default '',
  address2 text not null default '',
  city text not null default '',
  region text not null default '',
  postal_code text not null default '',
  country text not null default 'United States',
  timezone text not null default 'America/Los_Angeles',
  travel_timezone text not null default '',
  birth_year integer,
  gender text not null default '',
  gender_self_describe text not null default '',
  notes text not null default '',
  plan text not null default 'free',
  billing_period text not null default '',
  plan_renews_at timestamptz,
  cancel_at_period_end boolean not null default false,
  home_mode text not null default 'standard',
  onboarding_step text not null default 'welcome',
  sms_opt_in boolean not null default false,
  location_enabled boolean not null default false,
  notify_push boolean not null default true,
  notify_email boolean not null default true,
  quiet_start text not null default '',
  quiet_end text not null default '',
  clock_offset_ms bigint not null default 0,
  is_demo boolean not null default false,
  family_id text,
  family_role text not null default '',
  reminder_sms text not null default '',
  missed_sms text not null default '',
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists sessions (
  id text primary key,
  account_id text not null references accounts(id),
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists families (
  id text primary key,
  owner_account_id text not null,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists family_invites (
  id text primary key,
  family_id text not null,
  email text not null,
  token_hash text not null unique,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists contacts (
  id text primary key,
  account_id text not null references accounts(id),
  first_name text not null,
  last_name text not null,
  phone text not null default '',
  phone_country text not null default '+1',
  email text not null default '',
  sort_order integer not null default 1,
  notify_im_ok boolean not null default true,
  notify_checkin boolean not null default false,
  notify_missed boolean not null default true,
  notify_help boolean not null default true,
  consent_status text not null default 'pending',
  consent_token text not null unique,
  status_token text not null unique,
  consent_at timestamptz,
  stopped_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists schedules (
  id text primary key,
  account_id text not null references accounts(id),
  kind text not null,
  title text not null default 'Check-in',
  frequency text not null default '',
  local_time text not null default '21:00',
  due_at timestamptz,
  next_due_at timestamptz,
  last_checkin_at timestamptz,
  streak integer not null default 0,
  paused_until timestamptz,
  snooze_until timestamptz,
  status text not null default 'active',
  grace_minutes integer not null default 30,
  text_hours numeric not null default 1,
  call_hours numeric not null default 2,
  contact_hours numeric not null default 4,
  created_at timestamptz not null default now()
);

create table if not exists checkins (
  id text primary key,
  account_id text not null references accounts(id),
  schedule_id text,
  kind text not null,
  template text not null default '',
  note text not null default '',
  idempotency_key text not null,
  location_lat double precision,
  location_lng double precision,
  location_shared boolean not null default false,
  delivery_status text not null default 'recorded',
  created_at timestamptz not null default now(),
  unique (account_id, idempotency_key)
);

create table if not exists escalations (
  id text primary key,
  account_id text not null references accounts(id),
  schedule_id text not null,
  missed_at timestamptz not null,
  step text not null default 'missed',
  status text not null default 'open',
  member_texted_at timestamptz,
  member_called_at timestamptz,
  contacts_notified_at timestamptz,
  safety_released_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists acknowledgements (
  id text primary key,
  escalation_id text not null,
  contact_id text not null,
  account_id text not null,
  created_at timestamptz not null default now(),
  unique (escalation_id, contact_id)
);

create table if not exists safety_pages (
  id text primary key,
  account_id text not null references accounts(id),
  title text not null,
  event_details text not null default '',
  notes text not null default '',
  meeting_location text not null default '',
  vehicle text not null default '',
  photo_name text not null default '',
  photo_data text not null default '',
  share_token text not null unique,
  expires_at timestamptz,
  revoked_at timestamptz,
  released_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists messages (
  id text primary key,
  account_id text,
  channel text not null,
  direction text not null default 'outbound',
  recipient text not null,
  subject text not null default '',
  body text not null,
  status text not null default 'simulated',
  provider text not null default 'demo',
  related_kind text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists consent_records (
  id text primary key,
  account_id text,
  subject_type text not null,
  subject_id text not null,
  phone text not null default '',
  action text not null,
  disclosure_version text not null,
  disclosure_text text not null,
  method text not null,
  created_at timestamptz not null default now()
);

create table if not exists activity (
  id text primary key,
  account_id text not null references accounts(id),
  kind text not null,
  detail text not null,
  created_at timestamptz not null default now()
);

create table if not exists password_resets (
  id text primary key,
  account_id text not null references accounts(id),
  code_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists sms_suppressions (
  phone text primary key,
  reason text not null,
  created_at timestamptz not null default now()
);

create index if not exists contacts_account_idx on contacts(account_id);
create index if not exists schedules_account_idx on schedules(account_id);
create index if not exists messages_account_idx on messages(account_id);
create index if not exists sessions_account_idx on sessions(account_id);
