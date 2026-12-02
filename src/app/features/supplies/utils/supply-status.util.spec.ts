import { SupplyStatus } from '../models/supply.model';
import {
    getSupplyStatusView,
    SUPPLY_STATUS_ICONS,
    SUPPLY_STATUS_LABELS,
    SUPPLY_STATUS_TEXT_CLASSES,
} from './supply-status.util';

describe('supply-status.util', () => {
    const statuses: SupplyStatus[] = ['enough', 'low', 'out'];

    it('подписывает статусы по README §5.3', () => {
        expect(SUPPLY_STATUS_LABELS.enough).toBe('Достаточно');
        expect(SUPPLY_STATUS_LABELS.low).toBe('Мало');
        expect(SUPPLY_STATUS_LABELS.out).toBe('Закончилось');
    });

    it('«закончилось» — danger, «мало» — warning, «достаточно» — success', () => {
        expect(SUPPLY_STATUS_TEXT_CLASSES.out).toBe('text-stat-danger');
        expect(SUPPLY_STATUS_TEXT_CLASSES.low).toBe('text-stat-warning');
        expect(SUPPLY_STATUS_TEXT_CLASSES.enough).toBe('text-stat-success');
    });

    it('для каждого статуса отдаёт иконку, цвет и текст', () => {
        for (const status of statuses) {
            const view = getSupplyStatusView(status);

            expect(view.iconClass).toContain(SUPPLY_STATUS_ICONS[status]);
            expect(view.iconClass).toContain(SUPPLY_STATUS_TEXT_CLASSES[status]);
            expect(view.textClass).toContain('text-sm font-medium');
            expect(view.textClass).toContain(SUPPLY_STATUS_TEXT_CLASSES[status]);
            expect(view.text).toBe(SUPPLY_STATUS_LABELS[status]);
        }
    });
});
