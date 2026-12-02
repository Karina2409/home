import {
    calculateFridgeStatus,
    countFinishedFridgeItems,
    countFridgeItemsByStatus,
    dayDiff,
    FRIDGE_URGENT_STATUSES,
    getFridgeStatusBadgeClass,
    getFridgeStatusColorClass,
    getFridgeStatusLabel,
    getFridgeStatusView,
    isFridgeItemFinished,
    pluralizeDays,
} from './fridge-status.util';

describe('fridge-status.util', () => {
    const now = new Date('2025-06-10T12:00:00');

    it('считает разницу в календарных сутках (README §5.1)', () => {
        expect(dayDiff('2025-06-10', now)).toBe(0);
        expect(dayDiff('2025-06-13', now)).toBe(3);
        expect(dayDiff('2025-06-09', now)).toBe(-1);
        // время суток не влияет на результат
        expect(dayDiff('2025-06-11', new Date('2025-06-10T23:59:59'))).toBe(1);
    });

    it('считает просроченный продукт', () => {
        expect(calculateFridgeStatus('2025-06-09', now)).toBe('expired');
        expect(calculateFridgeStatus('2025-05-01', now)).toBe('expired');
    });

    it('считает продукт, истекающий сегодня или завтра (d = 0..1)', () => {
        expect(calculateFridgeStatus('2025-06-10', now)).toBe('expiring_today');
        expect(calculateFridgeStatus('2025-06-11', now)).toBe('expiring_today');
    });

    it('считает продукт, истекающий скоро (d = 2..3)', () => {
        expect(calculateFridgeStatus('2025-06-12', now)).toBe('expiring_soon');
        expect(calculateFridgeStatus('2025-06-13', now)).toBe('expiring_soon');
    });

    it('считает продукт в норме (d ≥ 4)', () => {
        expect(calculateFridgeStatus('2025-06-14', now)).toBe('ok');
    });

    it('возвращает подписи с учётом количества дней', () => {
        expect(getFridgeStatusLabel('expired')).toBe('Просрочено');
        expect(getFridgeStatusLabel('ok')).toBe('Срок в порядке');
        expect(getFridgeStatusLabel('expiring_today', '2025-06-10', now)).toBe('Истекает сегодня');
        expect(getFridgeStatusLabel('expiring_today', '2025-06-11', now)).toBe('Истекает завтра');
        expect(getFridgeStatusLabel('expiring_soon', '2025-06-13', now)).toBe('Истекает через 3 дн.');
    });

    it('возвращает классы цветов статусов', () => {
        expect(getFridgeStatusColorClass('expired')).toBe('bg-danger/10 text-danger');
        expect(getFridgeStatusColorClass('expiring_today')).toBe('bg-warning/10 text-warning');
        expect(getFridgeStatusColorClass('expiring_soon')).toBe('bg-primary/10 text-primary-dark');
        expect(getFridgeStatusColorClass('ok')).toBe('bg-success/10 text-success');
    });

    it('бейдж статуса содержит и геометрию, и цвет', () => {
        const badge = getFridgeStatusBadgeClass('ok');
        expect(badge).toContain('inline-flex');
        expect(badge).toContain('px-2.5');
        expect(badge).toContain('bg-success/10 text-success');
        expect(getFridgeStatusBadgeClass('expired')).toContain('bg-danger/10 text-danger');
    });

    it('считает количество позиций по группам статусов для аналитики', () => {
        const items = [
            { status: 'ok' as const },
            { status: 'ok' as const },
            { status: 'expiring_today' as const },
            { status: 'expiring_soon' as const },
            { status: 'expired' as const },
        ];

        expect(countFridgeItemsByStatus(items, ['ok'])).toBe(2);
        expect(countFridgeItemsByStatus(items, FRIDGE_URGENT_STATUSES)).toBe(2);
        expect(countFridgeItemsByStatus(items, ['expired'])).toBe(1);
        expect(countFridgeItemsByStatus([], ['ok'])).toBe(0);
    });

    it('считает продукт закончившимся по нулевому количеству', () => {
        expect(isFridgeItemFinished({ quantity: 0 })).toBe(true);
        expect(isFridgeItemFinished({ quantity: 0.5 })).toBe(false);
        expect(countFinishedFridgeItems([{ quantity: 0 }, { quantity: 2 }, { quantity: 0 }])).toBe(2);
        expect(countFinishedFridgeItems([])).toBe(0);
    });

    it('склоняет слово «день»', () => {
        expect(pluralizeDays(1)).toBe('день');
        expect(pluralizeDays(2)).toBe('дня');
        expect(pluralizeDays(4)).toBe('дня');
        expect(pluralizeDays(5)).toBe('дней');
        expect(pluralizeDays(11)).toBe('дней');
        expect(pluralizeDays(21)).toBe('день');
    });

    it('строит строку статуса под чертой: иконка + текст без фона', () => {
        const ok = getFridgeStatusView({ status: 'ok', quantity: 2, expirationDate: '2025-06-20' }, now);
        expect(ok.text).toBe('Срок в порядке');
        expect(ok.iconClass).toContain('pi pi-check-circle');
        expect(ok.iconClass).toContain('text-stat-success');
        expect(ok.textClass).not.toContain('bg-');

        const soon = getFridgeStatusView({ status: 'expiring_soon', quantity: 1, expirationDate: '2025-06-13' }, now);
        expect(soon.text).toBe('3 дня до конца');
        expect(soon.iconClass).toContain('pi pi-clock');
        expect(soon.iconClass).toContain('text-stat-warning');

        const tomorrow = getFridgeStatusView(
            { status: 'expiring_today', quantity: 1, expirationDate: '2025-06-11' },
            now,
        );
        expect(tomorrow.text).toBe('1 день до конца');

        const today = getFridgeStatusView({ status: 'expiring_today', quantity: 1, expirationDate: '2025-06-10' }, now);
        expect(today.text).toBe('Истекает сегодня');

        const expired = getFridgeStatusView({ status: 'expired', quantity: 1, expirationDate: '2025-06-01' }, now);
        expect(expired.text).toBe('Просрочено');
        expect(expired.iconClass).toContain('pi pi-exclamation-triangle');
        expect(expired.iconClass).toContain('text-stat-danger');

        const finished = getFridgeStatusView({ status: 'ok', quantity: 0, expirationDate: '2025-06-20' }, now);
        expect(finished.text).toBe('Закончилось');
        expect(finished.iconClass).toContain('pi pi-times-circle');
        expect(finished.iconClass).toContain('text-stat-danger');
    });
});
