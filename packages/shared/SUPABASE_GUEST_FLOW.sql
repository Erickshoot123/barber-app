-- ============================================================
-- Supabase migration for guest booking flow + financial reports
-- ============================================================

-- 1) Lightweight guest identity (name + phone + email)
create table if not exists public.guest_customers (
  id uuid primary key default gen_random_uuid(),
  name varchar(120) not null,
  phone varchar(20) not null unique,
  email varchar(255),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.guest_customers
  add column if not exists email varchar(255);

create index if not exists idx_guest_customers_phone on public.guest_customers(phone);

-- 2) Appointments enriched for public flow and accounting
alter table public.appointments
  add column if not exists guest_customer_id uuid references public.guest_customers(id) on delete set null,
  add column if not exists customer_name varchar(120),
  add column if not exists customer_phone varchar(20),
  add column if not exists status varchar(50) default 'pending',
  add column if not exists completed_at timestamptz,
  add column if not exists total_price numeric(10,2);

create index if not exists idx_appointments_guest_customer_id on public.appointments(guest_customer_id);
create index if not exists idx_appointments_customer_phone on public.appointments(customer_phone);
create index if not exists idx_appointments_date_status on public.appointments(appointment_date, status);

create table if not exists public.barber_schedules (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references public.barbers(id) on delete cascade,
  day_of_week integer not null default 0,
  start_time time not null,
  end_time time not null,
  lunch_start time,
  lunch_end time,
  is_active boolean default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_day check (day_of_week >= 0 and day_of_week < 7),
  constraint valid_schedule check (start_time < end_time)
);

create table if not exists public.barber_blocked_slots (
  id uuid primary key default gen_random_uuid(),
  barber_id uuid not null references public.barbers(id) on delete cascade,
  blocked_date date not null,
  start_time time not null,
  end_time time not null,
  reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint valid_blocked_time check (start_time < end_time)
);

create table if not exists public.client_blacklist (
  id uuid primary key default gen_random_uuid(),
  phone varchar(20) not null unique,
  reason text,
  created_at timestamptz not null default now()
);

alter table public.product_sales
  add column if not exists appointment_id uuid references public.appointments(id) on delete set null;

-- Ensure service price exists (used for totals)
alter table public.services
  add column if not exists price numeric(10,2) not null default 0,
  add column if not exists commission_pct numeric(5,4) not null default 0.40;

alter table public.barbers
  add column if not exists commission_pct numeric(5,4);

-- 3) Helper trigger for updated_at in guest_customers
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_guest_customers_updated_at on public.guest_customers;
create trigger trg_guest_customers_updated_at
before update on public.guest_customers
for each row
execute function public.set_updated_at();

create or replace function public.block_client_by_no_show()
returns trigger as $$
declare
  v_no_show_count integer;
begin
  if new.status <> 'no_show' or old.status = 'no_show' then
    return new;
  end if;

  if new.customer_phone is null then
    return new;
  end if;

  select count(*) into v_no_show_count
  from public.appointments
  where customer_phone = new.customer_phone
    and status = 'no_show';

  if v_no_show_count >= 3 then
    insert into public.client_blacklist (phone, reason, created_at)
    values (new.customer_phone, 'Restringido después de 3 no-shows', now())
    on conflict (phone) do nothing;
  end if;

  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_block_client_blacklist on public.appointments;
create trigger trg_block_client_blacklist
after update of status on public.appointments
for each row
execute function public.block_client_by_no_show();

-- 4) Financial view for daily cash cut
create or replace view public.daily_cash_cut as
select
  appointment_date,
  count(*) filter (where status = 'completed') as completed_appointments,
  coalesce(sum(total_price) filter (where status = 'completed'), 0)::numeric(10,2) as total_revenue,
  case
    when count(*) filter (where status = 'completed') = 0 then 0
    else (
      coalesce(sum(total_price) filter (where status = 'completed'), 0) /
      count(*) filter (where status = 'completed')
    )::numeric(10,2)
  end as average_ticket
from public.appointments
group by appointment_date
order by appointment_date desc;

-- 5) Optional: backfill total_price from services when missing
update public.appointments a
set total_price = s.price
from public.services s
where a.service_id = s.id
  and (a.total_price is null or a.total_price = 0);
