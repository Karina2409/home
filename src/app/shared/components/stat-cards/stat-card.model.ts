/** Цветовой тон иконки в плитке статистики. */
export type StatTone = 'success' | 'warning' | 'danger';

export interface StatCard {
    label: string;
    value: number;
    /** Классы иконки, например `pi pi-box`. */
    icon: string;
    /** Полный набор классов плитки: геометрия + цвет из токенов `@theme`. */
    iconClass: string;
}

/**
 * Геометрия плитки иконки. На мобильном — компактная (три карточки в строку),
 * с `sm` — как в макете. Классы отдаём в шаблон одной строкой, потому что биндинг
 * `[class]` перезаписывает статический атрибут `class` целиком (AGENTS §3.2).
 */
const ICON_TILE_BASE =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base sm:h-12 sm:w-12 sm:text-xl';

/** Тона — токены `--color-stat-*` из `styles.scss`, единые для всех страниц. */
const TONE_CLASSES: Record<StatTone, string> = {
    success: 'bg-stat-success/10 text-stat-success',
    warning: 'bg-stat-warning/10 text-stat-warning',
    danger: 'bg-stat-danger/10 text-stat-danger',
};

export function createStatCard(label: string, value: number, icon: string, tone: StatTone): StatCard {
    return { label, value, icon, iconClass: `${ICON_TILE_BASE} ${TONE_CLASSES[tone]}` };
}
