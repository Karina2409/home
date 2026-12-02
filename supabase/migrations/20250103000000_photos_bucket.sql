-- =====================================================================
-- Home — bucket Supabase Storage для фото (продукты, блюда)
-- =====================================================================
-- Файл идемпотентный: можно запускать повторно.
--
-- Что делает:
--   1. Создаёт публичный bucket `photos` (чтение по публичному URL без авторизации).
--   2. Разрешает залогиненным загрузку/перезапись/удаление объектов в этом bucket.
--
-- Путь файла: <сущность>/<uuid>.<ext>, например fridge/8f1c…-…/jpg.
-- В БД хранится только публичный URL (fridge.photo_url).
--
-- Запуск: Supabase Dashboard -> SQL Editor -> вставить целиком -> Run.
-- =====================================================================

begin;

insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do update set public = true;

drop policy if exists "photos_read" on storage.objects;
create policy "photos_read" on storage.objects
    for select to authenticated
    using (bucket_id = 'photos');

drop policy if exists "photos_insert" on storage.objects;
create policy "photos_insert" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'photos');

drop policy if exists "photos_update" on storage.objects;
create policy "photos_update" on storage.objects
    for update to authenticated
    using (bucket_id = 'photos')
    with check (bucket_id = 'photos');

drop policy if exists "photos_delete" on storage.objects;
create policy "photos_delete" on storage.objects
    for delete to authenticated
    using (bucket_id = 'photos');

commit;
