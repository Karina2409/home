import { FridgeItemStatus } from '../models/fridge.model';

const MS_PER_DAY = 1000 * 60 * 60 * 24;

/** Локальная полночь для даты (сбрасываем время). */
function startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * `dayDiff(expiration_date, today)` из README §5.1–5.2: целое число календарных
 * суток между датами, а не `Math.floor` от миллисекунд.
 * `d > 0` — срок ещё не истёк, `d < 0` — просрочено.
 */
export function dayDiff(expirationDate: string, today: Date = new Date()): number {
    const expiry = startOfDay(new Date(expirationDate));
    const current = startOfDay(today);

    return Math.round((expiry.getTime() - current.getTime()) / MS_PER_DAY);
}

/**
 * Статус продукта по сроку годности (README §5.2):
 * `d < 0` — `expired`, `d = 0..1` — `expiring_today`,
 * `d = 2..3` — `expiring_soon`, `d ≥ 4` — `ok`.
 */
export function calculateFridgeStatus(expirationDate: string, today: Date = new Date()): FridgeItemStatus {
    const d = dayDiff(expirationDate, today);

    if (d < 0) return 'expired';
    if (d <= 1) return 'expiring_today';
    if (d <= 3) return 'expiring_soon';
    return 'ok';
}

export const FRIDGE_STATUS_LABELS: Record<FridgeItemStatus, string> = {
    expired: 'Просрочено',
    expiring_today: 'Истекает сегодня',
    expiring_soon: 'Истекает скоро',
    ok: 'Срок в порядке',
};

export const FRIDGE_STATUS_COLORS: Record<FridgeItemStatus, string> = {
    expired: 'bg-danger/10 text-danger',
    expiring_today: 'bg-warning/10 text-warning',
    expiring_soon: 'bg-primary/10 text-primary-dark',
    ok: 'bg-success/10 text-success',
};

/** Геометрия и типографика бейджа статуса — одинаковая для списка и детали. */
export const FRIDGE_STATUS_BADGE_BASE =
    'inline-flex max-w-full items-center rounded-lg px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase';

/**
 * Полный набор классов бейджа статуса (базовые + цветовые одной строкой).
 * Возвращаем всё сразу, потому что биндинг `[class]` в Angular перезаписывает
 * статический атрибут `class` целиком — базовые классы из шаблона были бы потеряны.
 */
export function getFridgeStatusBadgeClass(status: FridgeItemStatus): string {
    return `${FRIDGE_STATUS_BADGE_BASE} ${FRIDGE_STATUS_COLORS[status]}`;
}

/**
 * Текст статуса для UI. Для `expiring_today` и `expiring_soon` зависит от `d`,
 * поэтому передаём дату: «Истекает сегодня» / «Истекает завтра» / «Истекает через N дн.».
 */
export function getFridgeStatusLabel(
    status: FridgeItemStatus,
    expirationDate?: string,
    today: Date = new Date(),
): string {
    if (!expirationDate) return FRIDGE_STATUS_LABELS[status];

    const d = dayDiff(expirationDate, today);

    if (status === 'expiring_today') return d === 1 ? 'Истекает завтра' : 'Истекает сегодня';
    if (status === 'expiring_soon') return `Истекает через ${d} дн.`;

    return FRIDGE_STATUS_LABELS[status];
}

export function getFridgeStatusColorClass(status: FridgeItemStatus): string {
    return FRIDGE_STATUS_COLORS[status];
}

/**
 * Продукт «закончился»: количество уменьшили до нуля. Позиция остаётся в списке,
 * но помечается как завершённая (карточка приглушается, статус «Закончилось»).
 */
export function isFridgeItemFinished(item: { quantity: number }): boolean {
    return item.quantity <= 0;
}

/** Иконка статуса для строки без фона в карточке продукта. */
export const FRIDGE_STATUS_ICONS: Record<FridgeItemStatus, string> = {
    expired: 'pi pi-exclamation-triangle',
    expiring_today: 'pi pi-clock',
    expiring_soon: 'pi pi-clock',
    ok: 'pi pi-check-circle',
};

/** Только цвет иконки и текста — статус в карточке рисуется без фона. */
export const FRIDGE_STATUS_TEXT_CLASSES: Record<FridgeItemStatus, string> = {
    expired: 'text-stat-danger',
    expiring_today: 'text-stat-warning',
    expiring_soon: 'text-stat-warning',
    ok: 'text-stat-success',
};

/** Русская форма слова «день»: 1 день, 3 дня, 5 дней. */
export function pluralizeDays(days: number): string {
    const abs = Math.abs(days) % 100;
    if (abs >= 11 && abs <= 14) return 'дней';

    const last = abs % 10;
    if (last === 1) return 'день';
    if (last >= 2 && last <= 4) return 'дня';

    return 'дней';
}

/** Готовая строка статуса для карточки: иконка + текст + цвета одной строкой. */
export interface FridgeStatusView {
    /** Полный набор классов иконки (геометрия `pi` + цвет). */
    iconClass: string;
    text: string;
    /** Полный набор классов текста (типографика + цвет). */
    textClass: string;
}

const STATUS_TEXT_BASE = 'text-sm font-medium';

/**
 * Статус продукта для строки под чертой в карточке (AGENTS §3.2: классы отдаём
 * целиком, потому что `[class]` перезаписывает статический `class`).
 * Тексты: «Срок в порядке», «N дня до конца», «Просрочено», «Закончилось».
 */
export function getFridgeStatusView(
    item: { status: FridgeItemStatus; quantity: number; expirationDate: string },
    today: Date = new Date(),
): FridgeStatusView {
    if (isFridgeItemFinished(item)) {
        return {
            iconClass: `pi pi-times-circle ${FRIDGE_STATUS_TEXT_CLASSES.expired}`,
            text: 'Закончилось',
            textClass: `${STATUS_TEXT_BASE} ${FRIDGE_STATUS_TEXT_CLASSES.expired}`,
        };
    }

    const days = dayDiff(item.expirationDate, today);
    const text =
        item.status === 'ok'
            ? 'Срок в порядке'
            : item.status === 'expired'
              ? 'Просрочено'
              : days === 0
                ? 'Истекает сегодня'
                : `${days} ${pluralizeDays(days)} до конца`;

    return {
        iconClass: `${FRIDGE_STATUS_ICONS[item.status]} ${FRIDGE_STATUS_TEXT_CLASSES[item.status]}`,
        text,
        textClass: `${STATUS_TEXT_BASE} ${FRIDGE_STATUS_TEXT_CLASSES[item.status]}`,
    };
}

/** Группы статусов для аналитики на странице «Продукты». */
export const FRIDGE_URGENT_STATUSES: readonly FridgeItemStatus[] = ['expiring_today', 'expiring_soon'];

/** Количество позиций с указанными статусами (исходные данные для счётчиков). */
export function countFridgeItemsByStatus(
    items: readonly { status: FridgeItemStatus }[],
    statuses: readonly FridgeItemStatus[],
): number {
    return items.filter((item) => statuses.includes(item.status)).length;
}

/** Количество «закончившихся» позиций (quantity = 0) для аналитики. */
export function countFinishedFridgeItems(items: readonly { quantity: number }[]): number {
    return items.filter(isFridgeItemFinished).length;
}
