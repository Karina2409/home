-- =====================================================================
-- Home — справочник единиц измерения (units)
-- =====================================================================
-- Файл идемпотентный: можно запускать повторно.
--
-- Что делает:
--   1. Создаёт public.units (id, name, abbreviation, created_at).
--   2. Наполняет справочник базовым набором значений.
--   3. Включает RLS: полный доступ залогиненным (AGENTS §4.4), anon — нет.
--
-- Таблица используется экраном «Настройки → Справочники → Единицы
-- измерения» и выпадающим списком в форме продукта (холодильник).
--
-- Запуск: Supabase Dashboard -> SQL Editor -> вставить целиком -> Run.
-- =====================================================================

begin;

create table if not exists public.units (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    abbreviation text not null,
    created_at timestamptz not null default now()
);

-- уникальность без учёта регистра: «Грамм» и «грамм» — одна единица
create unique index if not exists units_name_key on public.units (lower(name));
create unique index if not exists units_abbreviation_key on public.units (lower(abbreviation));

-- seed справочника (повторный запуск ничего не дублирует)
insert into public.units (name, abbreviation) values
    ('Штука', 'шт'),
    ('Грамм', 'г'),
    ('Килограмм', 'кг'),
    ('Миллилитр', 'мл'),
    ('Литр', 'л'),
    ('Упаковка', 'уп'),
    ('Пачка', 'пач')
on conflict do nothing;

alter table public.units enable row level security;

revoke all on public.units from anon;
grant select, insert, update, delete on public.units to authenticated;

drop policy if exists "Полный доступ" on public.units;
create policy "Полный доступ" on public.units
    for all to authenticated using (true) with check (true);

commit;
