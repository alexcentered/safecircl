create table if not exists auth_limits (
  limit_key text primary key,
  window_start timestamptz not null default now(),
  attempts integer not null default 0
);

alter table contacts add column if not exists email_consent boolean not null default false;

update contacts
set email_consent = true
where consent_status = 'opted_in' and email <> '' and email_consent = false;
