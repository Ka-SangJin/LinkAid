create table if not exists public.rescue_requests (
    id uuid primary key,
    message text not null
        check (length(trim(message)) > 0),
    latitude double precision,
    longitude double precision,
    accuracy double precision,
    created_at timestamptz not null,
    received_at timestamptz not null default now(),

    check (
        (
            latitude is null
            and longitude is null
            and accuracy is null
        )
        or
        (
            latitude is not null
            and longitude is not null
            and accuracy is not null
            and latitude between -90 and 90
            and longitude between -180 and 180
            and accuracy >= 0
        )
    )
);

create index if not exists rescue_requests_received_at_idx
on public.rescue_requests (received_at desc);

alter table public.rescue_requests
enable row level security;

revoke all on table public.rescue_requests
from public, anon, authenticated, service_role;

grant select, insert on table public.rescue_requests
to service_role;