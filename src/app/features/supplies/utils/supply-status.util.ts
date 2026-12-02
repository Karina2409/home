import { SupplyStatus } from '../models/supply.model';

/** Иконка, цвет и текст статуса запаса в карточке (README §5.3). */
export interface SupplyStatusView {
    iconClass: string;
    textClass: string;
    text: string;
}

/** Текст статуса: индикация дублируется словами, а не только цветом (README §5.3). */
export const SUPPLY_STATUS_LABELS: Record<SupplyStatus, string> = {
    enough: 'Достаточно',
    low: 'Мало',
    out: 'Закончилось',
};

/** Иконка статуса для строки без фона в карточке запаса. */
export const SUPPLY_STATUS_ICONS: Record<SupplyStatus, string> = {
    enough: 'pi pi-check-circle',
    low: 'pi pi-exclamation-triangle',
    out: 'pi pi-times-circle',
};

/** Только цвет иконки и текста — статус в карточке рисуется без фона. */
export const SUPPLY_STATUS_TEXT_CLASSES: Record<SupplyStatus, string> = {
    enough: 'text-stat-success',
    low: 'text-stat-warning',
    out: 'text-stat-danger',
};

/** Типографика строки статуса — та же, что в карточке продукта. */
const STATUS_TEXT_BASE = 'text-sm font-medium';

/**
 * Полные наборы классов, потому что `[class]` в Angular перезаписывает статический
 * `class` целиком (AGENTS §3.2) — иначе иконка теряла бы размер, а текст — типографику.
 */
export function getSupplyStatusView(status: SupplyStatus): SupplyStatusView {
    const color = SUPPLY_STATUS_TEXT_CLASSES[status];

    return {
        iconClass: `${SUPPLY_STATUS_ICONS[status]} ${color}`,
        textClass: `${STATUS_TEXT_BASE} ${color}`,
        text: SUPPLY_STATUS_LABELS[status],
    };
}
