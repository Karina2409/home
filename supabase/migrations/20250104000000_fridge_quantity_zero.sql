-- Продукт может «закончиться»: количество уменьшается до 0, но позиция остаётся
-- в списке и помечается как завершённая. Раньше схема запрещала ноль
-- (check quantity > 0), из-за чего кнопка «−» упиралась в 1.
-- Идемпотентно: constraint пересоздаётся, отрицательные значения чинятся.

update public.fridge set quantity = 0 where quantity < 0;

alter table public.fridge drop constraint if exists fridge_quantity_positive;
alter table public.fridge add constraint fridge_quantity_positive check (quantity >= 0);

-- Колонка quantity объявлена как numeric: значение по умолчанию и NOT NULL не трогаем,
-- но гарантируем, что ноль допустим для всех существующих строк.
update public.fridge set quantity = 0 where quantity is null;
