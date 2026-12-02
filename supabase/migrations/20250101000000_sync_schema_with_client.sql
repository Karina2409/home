-- =====================================================================
-- Home — приведение базы к схеме, которую ожидает текущий клиент
-- =====================================================================
-- Файл идемпотентный: его можно запускать повторно, в том числе на базе,
-- где уже применён исходный скрипт создания (profiles, products, dishes,
-- dish_ingredients, fridge, supplies, tasks + get_supplies()).
--
-- Что делает:
--   1. Создаёт отсутствующие таблицы (уборка, новинки, аптечка, пары,
--      рандомайзер, настройки).
--   2. Доводит существующие таблицы: переименовывает/добавляет колонки,
--      переносит данные из старой схемы (title -> name, recipe -> steps,
--      amount -> ingredients и т.д.).
--   3. Включает RLS, триггеры updated_at, создаёт настройки для профилей.
--   4. Пересоздаёт RPC get_supplies() (клиент читает запасы только через неё).
--
-- Запуск: Supabase Dashboard -> SQL Editor -> вставить целиком -> Run.
-- Перед запуском на «живой» базе сделайте backup (Database -> Backups).
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 0. Утилиты
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.profiles (id, email, full_name, avatar_url)
    values (
        new.id,
        new.email,
        coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', new.email),
        new.raw_user_meta_data ->> 'avatar_url'
    )
    on conflict (id) do nothing;
    return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
    id uuid references auth.users on delete cascade primary key,
    email text,
    full_name text,
    avatar_url text,
    created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. user_settings (код обновляет строку по id, читает maybeSingle())
-- ---------------------------------------------------------------------
create table if not exists public.user_settings (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles (id) on delete cascade,
    theme text not null default 'system',
    visible_tabs jsonb not null default
        '["dishes","fridge","supplies","tasks","cleaning","novelties","firstaid","couples","randomizer"]'::jsonb,
    push_enabled boolean not null default false,
    push_task_deadline boolean not null default true,
    push_task_assigned boolean not null default true,
    push_fridge_expiry boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.user_settings add column if not exists id uuid default gen_random_uuid();
update public.user_settings set id = gen_random_uuid() where id is null;
alter table public.user_settings alter column id set default gen_random_uuid();

alter table public.user_settings add column if not exists user_id uuid references public.profiles (id) on delete cascade;
alter table public.user_settings add column if not exists theme text not null default 'system';
alter table public.user_settings add column if not exists visible_tabs jsonb not null default
    '["dishes","fridge","supplies","tasks","cleaning","novelties","firstaid","couples","randomizer"]'::jsonb;
alter table public.user_settings add column if not exists push_enabled boolean not null default false;
alter table public.user_settings add column if not exists push_task_deadline boolean not null default true;
alter table public.user_settings add column if not exists push_task_assigned boolean not null default true;
alter table public.user_settings add column if not exists push_fridge_expiry boolean not null default true;
alter table public.user_settings add column if not exists created_at timestamptz not null default now();
alter table public.user_settings add column if not exists updated_at timestamptz not null default now();

alter table public.user_settings drop constraint if exists user_settings_theme_check;
alter table public.user_settings
    add constraint user_settings_theme_check check (theme in ('light', 'dark', 'system'));

create unique index if not exists user_settings_user_id_key on public.user_settings (user_id);

-- строки настроек для уже существующих профилей
insert into public.user_settings (user_id)
select p.id from public.profiles p
on conflict (user_id) do nothing;

create or replace function public.create_user_settings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
    insert into public.user_settings (user_id)
    values (new.id)
    on conflict (user_id) do nothing;
    return new;
end;
$$;

drop trigger if exists on_profile_created on public.profiles;
create trigger on_profile_created
    after insert on public.profiles
    for each row execute procedure public.create_user_settings();

-- ---------------------------------------------------------------------
-- 3. products (legacy-справочник; клиент его не использует, данные бережём)
-- ---------------------------------------------------------------------
create table if not exists public.products (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    image_url text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.products add column if not exists updated_at timestamptz not null default now();

-- ---------------------------------------------------------------------
-- 4. dishes: title -> name, cooking_time -> cook_time_minutes,
--            recipe -> steps (jsonb), ingredients (jsonb)
-- ---------------------------------------------------------------------
create table if not exists public.dishes (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    photo_url text,
    cook_time_minutes integer not null default 0,
    difficulty integer not null default 1,
    ingredients jsonb not null default '[]'::jsonb,
    steps jsonb not null default '[]'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'dishes' and column_name = 'title')
       and not exists (select 1 from information_schema.columns
                       where table_schema = 'public' and table_name = 'dishes' and column_name = 'name') then
        alter table public.dishes rename column title to name;
    end if;

    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'dishes' and column_name = 'cooking_time')
       and not exists (select 1 from information_schema.columns
                       where table_schema = 'public' and table_name = 'dishes' and column_name = 'cook_time_minutes') then
        alter table public.dishes rename column cooking_time to cook_time_minutes;
    end if;

    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'dishes' and column_name = 'image_url')
       and not exists (select 1 from information_schema.columns
                       where table_schema = 'public' and table_name = 'dishes' and column_name = 'photo_url') then
        alter table public.dishes rename column image_url to photo_url;
    end if;
end $$;

alter table public.dishes add column if not exists name text;
alter table public.dishes add column if not exists photo_url text;
alter table public.dishes add column if not exists cook_time_minutes integer not null default 0;
alter table public.dishes add column if not exists difficulty integer not null default 1;
alter table public.dishes add column if not exists ingredients jsonb not null default '[]'::jsonb;
alter table public.dishes add column if not exists steps jsonb not null default '[]'::jsonb;
alter table public.dishes add column if not exists created_at timestamptz not null default now();
alter table public.dishes add column if not exists updated_at timestamptz not null default now();

update public.dishes set name = 'Без названия' where name is null;

alter table public.dishes drop constraint if exists dishes_difficulty_check;
alter table public.dishes
    add constraint dishes_difficulty_check check (difficulty between 1 and 5);

-- recipe (text) -> steps (jsonb-массив строк), если старая колонка есть
do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'dishes' and column_name = 'recipe') then
        execute $sql$
            update public.dishes
               set steps = coalesce((
                     select jsonb_agg(line)
                       from (
                            select trim(l) as line
                              from regexp_split_to_table(coalesce(recipe, ''), E'\r?\n') as l
                             where trim(l) <> ''
                       ) s
                   ), '[]'::jsonb)
             where steps = '[]'::jsonb
        $sql$;
    end if;
end $$;

-- dish_ingredients (старая схема) -> dishes.ingredients
do $$
begin
    if exists (select 1 from information_schema.tables
               where table_schema = 'public' and table_name = 'dish_ingredients')
       and exists (select 1 from information_schema.columns
                   where table_schema = 'public' and table_name = 'dish_ingredients' and column_name = 'amount') then
        execute $sql$
            update public.dishes d
               set ingredients = coalesce((
                     select jsonb_agg(jsonb_build_object(
                                'name', p.name,
                                'quantity', coalesce(nullif(regexp_replace(regexp_replace(di.amount, ',', '.'),
                                                                          '[^0-9.].*$', ''), ''), '0')::numeric,
                                'unit', coalesce(substring(di.amount from '(кг|мл|г|л|шт|уп|пач)'), '')
                            ))
                       from public.dish_ingredients di
                       join public.products p on p.id = di.product_id
                      where di.dish_id = d.id
                   ), '[]'::jsonb)
             where d.ingredients = '[]'::jsonb
        $sql$;
    end if;
end $$;

-- ---------------------------------------------------------------------
-- 5. fridge: product_id -> product_name (text), quantity text -> numeric,
--            unit — отдельной колонкой
-- ---------------------------------------------------------------------
create table if not exists public.fridge (
    id uuid primary key default gen_random_uuid(),
    product_name text not null,
    photo_url text,
    quantity numeric not null default 1,
    unit text not null default 'шт',
    expiration_date date not null,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.fridge add column if not exists product_name text;
alter table public.fridge add column if not exists photo_url text;
alter table public.fridge add column if not exists quantity numeric not null default 1;
alter table public.fridge add column if not exists unit text not null default 'шт';
alter table public.fridge add column if not exists expiration_date date;
alter table public.fridge add column if not exists created_at timestamptz not null default now();
alter table public.fridge add column if not exists updated_at timestamptz not null default now();

-- единица измерения из старого текстового quantity ('1 шт', '0.5 л')
do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'fridge'
                 and column_name = 'quantity' and data_type = 'text') then
        update public.fridge
           set unit = coalesce(substring(quantity from '(кг|мл|г|л|шт|уп|пач)'), unit, 'шт')
         where quantity is not null;
    end if;
end $$;

-- название продукта из старого FK product_id
do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'fridge' and column_name = 'product_id') then
        update public.fridge f
           set product_name = coalesce(p.name, f.product_name)
          from public.products p
         where p.id = f.product_id
           and f.product_name is null;

        execute 'alter table public.fridge alter column product_id drop not null';
    end if;
end $$;

-- quantity: text -> numeric (снимаем текстовый DEFAULT '1 шт', иначе тип не меняется)
do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'fridge'
                 and column_name = 'quantity' and data_type = 'text') then
        execute 'alter table public.fridge alter column quantity drop default';
        alter table public.fridge
            alter column quantity type numeric
            using (coalesce(nullif(regexp_replace(regexp_replace(quantity, ',', '.'), '[^0-9.].*$', ''), ''), '1')::numeric);
    end if;
end $$;

alter table public.fridge alter column quantity set default 1;
update public.fridge set quantity = 1 where quantity is null;
update public.fridge set product_name = 'Продукт' where product_name is null;
alter table public.fridge alter column product_name set not null;

alter table public.fridge drop constraint if exists fridge_quantity_positive;
alter table public.fridge add constraint fridge_quantity_positive check (quantity > 0);

-- ---------------------------------------------------------------------
-- 6. supplies: min_threshold -> min_quantity + category/location/unit/icon/status
-- ---------------------------------------------------------------------
create table if not exists public.supplies (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    category text not null default 'Разное',
    location text not null default 'Кухня',
    quantity integer not null default 1,
    min_quantity integer not null default 1,
    unit text not null default 'шт',
    icon text default 'pi pi-box',
    icon_bg text default '#e8f5e9',
    status text not null default 'enough',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'supplies' and column_name = 'min_threshold')
       and not exists (select 1 from information_schema.columns
                       where table_schema = 'public' and table_name = 'supplies' and column_name = 'min_quantity') then
        alter table public.supplies rename column min_threshold to min_quantity;
    end if;
end $$;

alter table public.supplies add column if not exists name text;
alter table public.supplies add column if not exists category text not null default 'Разное';
alter table public.supplies add column if not exists location text not null default 'Кухня';
alter table public.supplies add column if not exists quantity integer not null default 1;
alter table public.supplies add column if not exists min_quantity integer not null default 1;
alter table public.supplies add column if not exists unit text not null default 'шт';
alter table public.supplies add column if not exists icon text default 'pi pi-box';
alter table public.supplies add column if not exists icon_bg text default '#e8f5e9';
alter table public.supplies add column if not exists status text not null default 'enough';
alter table public.supplies add column if not exists created_at timestamptz not null default now();
alter table public.supplies add column if not exists updated_at timestamptz not null default now();

update public.supplies
   set status = case
                  when quantity = 0 then 'out'
                  when quantity <= min_quantity then 'low'
                  else 'enough'
                end;

alter table public.supplies drop constraint if exists supplies_status_check;
alter table public.supplies
    add constraint supplies_status_check check (status in ('enough', 'low', 'out'));

alter table public.supplies drop constraint if exists supplies_quantity_check;
alter table public.supplies
    add constraint supplies_quantity_check check (quantity >= 0);

alter table public.supplies drop constraint if exists supplies_min_quantity_check;
alter table public.supplies
    add constraint supplies_min_quantity_check check (min_quantity >= 0);

-- ---------------------------------------------------------------------
-- 7. tasks: is_completed -> completed, + deadline/assignees/repeat_config
-- ---------------------------------------------------------------------
create table if not exists public.tasks (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    description text,
    deadline timestamptz,
    assignees jsonb not null default '[]'::jsonb,
    repeat_config jsonb,
    completed boolean not null default false,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'tasks' and column_name = 'is_completed')
       and not exists (select 1 from information_schema.columns
                       where table_schema = 'public' and table_name = 'tasks' and column_name = 'completed') then
        alter table public.tasks rename column is_completed to completed;
    end if;
end $$;

alter table public.tasks add column if not exists title text;
alter table public.tasks add column if not exists description text;
alter table public.tasks add column if not exists deadline timestamptz;
alter table public.tasks add column if not exists assignees jsonb not null default '[]'::jsonb;
alter table public.tasks add column if not exists repeat_config jsonb;
alter table public.tasks add column if not exists completed boolean not null default false;
alter table public.tasks add column if not exists created_at timestamptz not null default now();
alter table public.tasks add column if not exists updated_at timestamptz not null default now();

-- исполнитель (uid) -> имя в jsonb-массиве assignees
do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'tasks' and column_name = 'assigned_to') then
        update public.tasks t
           set assignees = to_jsonb(array[p.full_name])
          from public.profiles p
         where p.id = t.assigned_to
           and p.full_name is not null
           and t.assignees = '[]'::jsonb;
    end if;
end $$;

-- ---------------------------------------------------------------------
-- 8. cleaning_rooms + cleaning_tasks
-- ---------------------------------------------------------------------
create table if not exists public.cleaning_rooms (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    color text not null default '#C26D55',
    "order" integer not null default 0,
    status text not null default 'completed',
    task_count integer not null default 0,
    completed_task_count integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.cleaning_rooms add column if not exists name text;
alter table public.cleaning_rooms add column if not exists color text not null default '#C26D55';
alter table public.cleaning_rooms add column if not exists "order" integer not null default 0;
alter table public.cleaning_rooms add column if not exists status text not null default 'completed';
alter table public.cleaning_rooms add column if not exists task_count integer not null default 0;
alter table public.cleaning_rooms add column if not exists completed_task_count integer not null default 0;
alter table public.cleaning_rooms add column if not exists created_at timestamptz not null default now();
alter table public.cleaning_rooms add column if not exists updated_at timestamptz not null default now();

create table if not exists public.cleaning_tasks (
    id uuid primary key default gen_random_uuid(),
    room_id uuid not null references public.cleaning_rooms (id) on delete cascade,
    name text not null,
    frequency text not null default '',
    repeat_config jsonb not null default '{}'::jsonb,
    last_completed_at timestamptz,
    next_due_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.cleaning_tasks add column if not exists name text;
alter table public.cleaning_tasks add column if not exists frequency text not null default '';
alter table public.cleaning_tasks add column if not exists repeat_config jsonb not null default '{}'::jsonb;
alter table public.cleaning_tasks add column if not exists last_completed_at timestamptz;
alter table public.cleaning_tasks add column if not exists next_due_at timestamptz not null default now();
alter table public.cleaning_tasks add column if not exists created_at timestamptz not null default now();
alter table public.cleaning_tasks add column if not exists updated_at timestamptz not null default now();

-- агрегаты комнаты: клиент читает status/task_count/completed_task_count из строки
create or replace function public.refresh_room_aggregates(p_room_id uuid)
returns void
language plpgsql
as $$
declare
    v_total integer := 0;
    v_done integer := 0;
    v_status text := 'completed';
    v_prio integer := 0;
    v_task_status text;
    v_task_prio integer;
    r record;
begin
    if p_room_id is null then
        return;
    end if;

    for r in
        select t.last_completed_at, t.next_due_at
          from public.cleaning_tasks t
         where t.room_id = p_room_id
    loop
        v_total := v_total + 1;

        if r.last_completed_at is not null and r.next_due_at > now() then
            v_done := v_done + 1;
            v_task_status := 'completed';
            v_task_prio := 1;
        elsif (r.next_due_at::date - current_date) <= -2 then
            v_task_status := 'overdue-critical';
            v_task_prio := 5;
        elsif (r.next_due_at::date - current_date) = -1 then
            v_task_status := 'overdue';
            v_task_prio := 4;
        elsif (r.next_due_at::date - current_date) = 0 then
            v_task_status := 'due-today';
            v_task_prio := 3;
        elsif (r.next_due_at::date - current_date) = 1 then
            v_task_status := 'due-soon';
            v_task_prio := 2;
        else
            v_task_status := 'completed';
            v_task_prio := 1;
        end if;

        if v_task_prio > v_prio then
            v_prio := v_task_prio;
            v_status := v_task_status;
        end if;
    end loop;

    update public.cleaning_rooms
       set task_count = v_total,
           completed_task_count = v_done,
           status = v_status
     where id = p_room_id;
end;
$$;

create or replace function public.on_cleaning_task_change()
returns trigger
language plpgsql
as $$
begin
    perform public.refresh_room_aggregates(coalesce(new.room_id, old.room_id));

    if tg_op = 'UPDATE' and new.room_id is distinct from old.room_id then
        perform public.refresh_room_aggregates(old.room_id);
    end if;

    return null;
end;
$$;

drop trigger if exists cleaning_tasks_aggregate on public.cleaning_tasks;
create trigger cleaning_tasks_aggregate
    after insert or update or delete on public.cleaning_tasks
    for each row execute procedure public.on_cleaning_task_change();

-- первичный пересчёт для уже существующих комнат
do $$
declare
    r record;
begin
    for r in select id from public.cleaning_rooms loop
        perform public.refresh_room_aggregates(r.id);
    end loop;
end $$;

-- ---------------------------------------------------------------------
-- 9. novelties + novelty_comments
-- ---------------------------------------------------------------------
create table if not exists public.novelties (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    photo_url text,
    description text not null default '',
    status text not null default 'want',
    rating numeric not null default 0,
    likes integer not null default 0,
    dislikes integer not null default 0,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

do $$
begin
    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'novelties' and column_name = 'title')
       and not exists (select 1 from information_schema.columns
                       where table_schema = 'public' and table_name = 'novelties' and column_name = 'name') then
        alter table public.novelties rename column title to name;
    end if;

    if exists (select 1 from information_schema.columns
               where table_schema = 'public' and table_name = 'novelties' and column_name = 'image_url')
       and not exists (select 1 from information_schema.columns
                       where table_schema = 'public' and table_name = 'novelties' and column_name = 'photo_url') then
        alter table public.novelties rename column image_url to photo_url;
    end if;
end $$;

alter table public.novelties add column if not exists name text;
alter table public.novelties add column if not exists photo_url text;
alter table public.novelties add column if not exists description text not null default '';
alter table public.novelties add column if not exists status text not null default 'want';
alter table public.novelties add column if not exists rating numeric not null default 0;
alter table public.novelties add column if not exists likes integer not null default 0;
alter table public.novelties add column if not exists dislikes integer not null default 0;
alter table public.novelties add column if not exists created_at timestamptz not null default now();
alter table public.novelties add column if not exists updated_at timestamptz not null default now();

update public.novelties set status = 'want' where status = 'want_to_try';
update public.novelties set name = 'Без названия' where name is null;

alter table public.novelties drop constraint if exists novelties_status_check;
alter table public.novelties
    add constraint novelties_status_check check (status in ('want', 'liked', 'disliked'));

create table if not exists public.novelty_comments (
    id uuid primary key default gen_random_uuid(),
    novelty_id uuid not null references public.novelties (id) on delete cascade,
    text text not null,
    rating integer,
    user_id uuid references public.profiles (id) on delete cascade default auth.uid(),
    created_at timestamptz not null default now()
);

alter table public.novelty_comments add column if not exists user_id uuid references public.profiles (id) on delete cascade;
alter table public.novelty_comments alter column user_id set default auth.uid();

alter table public.novelty_comments drop constraint if exists novelty_comments_rating_check;
alter table public.novelty_comments
    add constraint novelty_comments_rating_check check (rating is null or rating between 1 and 5);

-- ---------------------------------------------------------------------
-- 10. medicines
-- ---------------------------------------------------------------------
create table if not exists public.medicines (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    photo_url text,
    expiry_date date not null,
    application_labels jsonb not null default '[]'::jsonb,
    application_methods text not null default '',
    description text not null default '',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.medicines add column if not exists name text;
alter table public.medicines add column if not exists photo_url text;
alter table public.medicines add column if not exists expiry_date date;
alter table public.medicines add column if not exists application_labels jsonb not null default '[]'::jsonb;
alter table public.medicines add column if not exists application_methods text not null default '';
alter table public.medicines add column if not exists description text not null default '';
alter table public.medicines add column if not exists created_at timestamptz not null default now();
alter table public.medicines add column if not exists updated_at timestamptz not null default now();

update public.medicines set expiry_date = current_date where expiry_date is null;
alter table public.medicines alter column expiry_date set not null;

-- ---------------------------------------------------------------------
-- 11. Вопросы пары
-- ---------------------------------------------------------------------
create table if not exists public.couples_questions (
    id uuid primary key default gen_random_uuid(),
    text text not null,
    category text not null default 'romantic',
    is_answered boolean not null default false,
    answer text,
    answered_at timestamptz,
    user_id uuid references public.profiles (id) on delete set null default auth.uid(),
    created_at timestamptz not null default now()
);

alter table public.couples_questions add column if not exists text text;
alter table public.couples_questions add column if not exists category text not null default 'romantic';
alter table public.couples_questions add column if not exists is_answered boolean not null default false;
alter table public.couples_questions add column if not exists answer text;
alter table public.couples_questions add column if not exists answered_at timestamptz;
alter table public.couples_questions add column if not exists user_id uuid references public.profiles (id) on delete set null;
alter table public.couples_questions alter column user_id set default auth.uid();
alter table public.couples_questions add column if not exists created_at timestamptz not null default now();

alter table public.couples_questions drop constraint if exists couples_questions_category_check;
alter table public.couples_questions
    add constraint couples_questions_category_check
    check (category in ('romantic', 'fun', 'deep', 'future', 'memories'));

create table if not exists public.couples_tasks (
    id uuid primary key default gen_random_uuid(),
    title text not null,
    description text not null default '',
    is_completed boolean not null default false,
    completed_at timestamptz,
    created_at timestamptz not null default now()
);

alter table public.couples_tasks add column if not exists title text;
alter table public.couples_tasks add column if not exists description text not null default '';
alter table public.couples_tasks add column if not exists is_completed boolean not null default false;
alter table public.couples_tasks add column if not exists completed_at timestamptz;
alter table public.couples_tasks add column if not exists created_at timestamptz not null default now();

create table if not exists public.couples_daily_questions (
    id uuid primary key default gen_random_uuid(),
    date date not null,
    question_id uuid references public.couples_questions (id) on delete cascade,
    answered_by_user1 boolean not null default false,
    answered_by_user2 boolean not null default false,
    user1_answer text,
    user2_answer text,
    created_at timestamptz not null default now()
);

alter table public.couples_daily_questions add column if not exists question_id uuid references public.couples_questions (id) on delete cascade;
alter table public.couples_daily_questions add column if not exists answered_by_user1 boolean not null default false;
alter table public.couples_daily_questions add column if not exists answered_by_user2 boolean not null default false;
alter table public.couples_daily_questions add column if not exists user1_answer text;
alter table public.couples_daily_questions add column if not exists user2_answer text;
alter table public.couples_daily_questions add column if not exists created_at timestamptz not null default now();

create unique index if not exists couples_daily_questions_date_key on public.couples_daily_questions (date);

-- ---------------------------------------------------------------------
-- 12. Рандомайзер
-- ---------------------------------------------------------------------
create table if not exists public.randomizer_lists (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    items jsonb not null default '[]'::jsonb,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.randomizer_lists add column if not exists items jsonb not null default '[]'::jsonb;
alter table public.randomizer_lists add column if not exists created_at timestamptz not null default now();
alter table public.randomizer_lists add column if not exists updated_at timestamptz not null default now();

create table if not exists public.randomizer_history (
    id uuid primary key default gen_random_uuid(),
    list_id uuid not null references public.randomizer_lists (id) on delete cascade,
    selected_item text not null,
    choice_type text not null default 'list',
    chosen_at timestamptz not null default now()
);

alter table public.randomizer_history add column if not exists choice_type text not null default 'list';
alter table public.randomizer_history add column if not exists chosen_at timestamptz not null default now();

alter table public.randomizer_history drop constraint if exists randomizer_history_choice_type_check;
alter table public.randomizer_history
    add constraint randomizer_history_choice_type_check check (choice_type in ('list', 'yesno'));

create table if not exists public.randomizer_yesno (
    id uuid primary key default gen_random_uuid(),
    question text not null,
    answer text not null default 'yes',
    decided_at timestamptz not null default now()
);

alter table public.randomizer_yesno add column if not exists answer text not null default 'yes';
alter table public.randomizer_yesno add column if not exists decided_at timestamptz not null default now();

alter table public.randomizer_yesno drop constraint if exists randomizer_yesno_answer_check;
alter table public.randomizer_yesno
    add constraint randomizer_yesno_answer_check check (answer in ('yes', 'no'));

-- ---------------------------------------------------------------------
-- 13. Триггеры updated_at
-- ---------------------------------------------------------------------
do $$
declare
    t text;
begin
    foreach t in array array[
        'products', 'dishes', 'fridge', 'supplies', 'tasks',
        'cleaning_rooms', 'cleaning_tasks', 'novelties', 'medicines',
        'randomizer_lists', 'user_settings'
    ]
    loop
        execute format('drop trigger if exists %I on public.%I', 'set_updated_at', t);
        execute format(
            'create trigger %I before update on public.%I for each row execute procedure public.set_updated_at()',
            'set_updated_at', t
        );
    end loop;
end $$;

-- ---------------------------------------------------------------------
-- 14. RPC get_supplies() — клиент читает запасы только через неё
-- ---------------------------------------------------------------------
create or replace function public.get_supplies()
returns setof public.supplies
language plpgsql
security definer
set search_path = public
as $$
begin
    if auth.uid() is null then
        raise exception 'Access denied: Authentication required'
            using errcode = 'insufficient_privilege';
    end if;

    return query
        select * from public.supplies order by created_at desc;
end;
$$;

grant execute on function public.get_supplies() to anon, authenticated;

-- ---------------------------------------------------------------------
-- 15. RLS
-- ---------------------------------------------------------------------
-- Включаем по явному statement на таблицу (не динамически): это видно линтеру
-- Supabase и читателю. anon не имеет доступа к данным приложения вообще,
-- authenticated — полный доступ (осознанное решение: два равноправных
-- пользователя, см. README §8.6 / AGENTS §4.4).

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.dishes enable row level security;
alter table public.fridge enable row level security;
alter table public.supplies enable row level security;
alter table public.tasks enable row level security;
alter table public.cleaning_rooms enable row level security;
alter table public.cleaning_tasks enable row level security;
alter table public.novelties enable row level security;
alter table public.novelty_comments enable row level security;
alter table public.medicines enable row level security;
alter table public.couples_questions enable row level security;
alter table public.couples_tasks enable row level security;
alter table public.couples_daily_questions enable row level security;
alter table public.randomizer_lists enable row level security;
alter table public.randomizer_history enable row level security;
alter table public.randomizer_yesno enable row level security;
alter table public.user_settings enable row level security;

-- legacy-таблица из исходной схемы: включаем RLS, если она ещё существует
do $$
begin
    if to_regclass('public.dish_ingredients') is not null then
        execute 'alter table public.dish_ingredients enable row level security';
        execute 'revoke all on public.dish_ingredients from anon';
    end if;
end $$;

-- anon (анонимный ключ) не должен читать/писать данные приложения
revoke all on public.profiles from anon;
revoke all on public.products from anon;
revoke all on public.dishes from anon;
revoke all on public.fridge from anon;
revoke all on public.supplies from anon;
revoke all on public.tasks from anon;
revoke all on public.cleaning_rooms from anon;
revoke all on public.cleaning_tasks from anon;
revoke all on public.novelties from anon;
revoke all on public.novelty_comments from anon;
revoke all on public.medicines from anon;
revoke all on public.couples_questions from anon;
revoke all on public.couples_tasks from anon;
revoke all on public.couples_daily_questions from anon;
revoke all on public.randomizer_lists from anon;
revoke all on public.randomizer_history from anon;
revoke all on public.randomizer_yesno from anon;
revoke all on public.user_settings from anon;

-- табличные привилегии для залогиненных (строки ограничивают политики ниже)
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.dishes to authenticated;
grant select, insert, update, delete on public.fridge to authenticated;
grant select, insert, update, delete on public.supplies to authenticated;
grant select, insert, update, delete on public.tasks to authenticated;
grant select, insert, update, delete on public.cleaning_rooms to authenticated;
grant select, insert, update, delete on public.cleaning_tasks to authenticated;
grant select, insert, update, delete on public.novelties to authenticated;
grant select, insert, update, delete on public.novelty_comments to authenticated;
grant select, insert, update, delete on public.medicines to authenticated;
grant select, insert, update, delete on public.couples_questions to authenticated;
grant select, insert, update, delete on public.couples_tasks to authenticated;
grant select, insert, update, delete on public.couples_daily_questions to authenticated;
grant select, insert, update, delete on public.randomizer_lists to authenticated;
grant select, insert, update, delete on public.randomizer_history to authenticated;
grant select, insert, update, delete on public.randomizer_yesno to authenticated;
grant select, insert, update, delete on public.user_settings to authenticated;

-- полный доступ для залогиненных (кроме настроек: только своя строка)
do $$
declare
    t text;
begin
    foreach t in array array[
        'products', 'dishes', 'fridge', 'supplies', 'tasks',
        'cleaning_rooms', 'cleaning_tasks', 'novelties', 'novelty_comments',
        'medicines', 'couples_questions', 'couples_tasks', 'couples_daily_questions',
        'randomizer_lists', 'randomizer_history', 'randomizer_yesno'
    ]
    loop
        execute format('drop policy if exists %I on public.%I', 'Полный доступ', t);
        execute format(
            'create policy %I on public.%I for all to authenticated using (true) with check (true)',
            'Полный доступ', t
        );
    end loop;
end $$;

drop policy if exists "Профили доступны всем залогиненным" on public.profiles;
create policy "Профили доступны всем залогиненным" on public.profiles
    for select to authenticated using (true);

drop policy if exists "Редактировать свой профиль" on public.profiles;
create policy "Редактировать свой профиль" on public.profiles
    for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists "Свои настройки" on public.user_settings;
create policy "Свои настройки" on public.user_settings
    for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- служебные функции не должны вызываться через REST анонимом;
-- get_supplies() доступна только залогиненным (внутри — та же проверка auth.uid())
revoke execute on function public.get_supplies() from anon;
revoke execute on function public.get_supplies() from public;
grant execute on function public.get_supplies() to authenticated;

revoke execute on function public.handle_new_user() from public;
revoke execute on function public.create_user_settings() from public;
revoke execute on function public.set_updated_at() from public;
revoke execute on function public.on_cleaning_task_change() from public;
revoke execute on function public.refresh_room_aggregates(uuid) from anon;

-- ---------------------------------------------------------------------
-- 16. Индексы под фактические запросы
-- ---------------------------------------------------------------------
create index if not exists fridge_expiration_date_idx on public.fridge (expiration_date);
create index if not exists dishes_created_at_idx on public.dishes (created_at desc);
create index if not exists tasks_created_at_idx on public.tasks (created_at desc);
create index if not exists cleaning_tasks_room_id_idx on public.cleaning_tasks (room_id);
create index if not exists novelty_comments_novelty_id_idx on public.novelty_comments (novelty_id);
create index if not exists randomizer_history_list_chosen_idx on public.randomizer_history (list_id, chosen_at desc);
create index if not exists medicines_name_idx on public.medicines (name);

commit;
