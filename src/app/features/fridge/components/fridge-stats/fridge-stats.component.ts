import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { createStatCard, StatCard } from '@shared/components/stat-cards/stat-card.model';
import { StatCardsComponent } from '@shared/components/stat-cards/stat-cards.component';

/**
 * Аналитика продуктов: всего / истекает скоро / закончилось.
 * Разметка и цвета — общие с запасами (`app-stat-cards`).
 */
@Component({
    selector: 'app-fridge-stats',
    imports: [StatCardsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './fridge-stats.component.html',
})
export class FridgeStatsComponent {
    readonly totalCount = input.required<number>();
    /** `expiring_today` + `expiring_soon` — срок подходит к концу. */
    readonly expiringCount = input.required<number>();
    /** Количество = 0 — продукт закончился. */
    readonly finishedCount = input.required<number>();

    protected readonly stats = computed<StatCard[]>(() => [
        createStatCard('Всего позиций', this.totalCount(), 'pi pi-box', 'success'),
        createStatCard('Истекает скоро', this.expiringCount(), 'pi pi-exclamation-triangle', 'warning'),
        createStatCard('Закончилось', this.finishedCount(), 'pi pi-times-circle', 'danger'),
    ]);
}
