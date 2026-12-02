import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { createStatCard, StatCard } from '@shared/components/stat-cards/stat-card.model';
import { StatCardsComponent } from '@shared/components/stat-cards/stat-cards.component';

/** Аналитика запасов: всего / мало / закончилось. */
@Component({
    selector: 'app-supply-stats',
    imports: [StatCardsComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './supply-stats.component.html',
    styleUrl: './supply-stats.component.scss',
})
export class SupplyStatsComponent {
    totalCount = input.required<number>();
    lowCount = input.required<number>();
    outCount = input.required<number>();

    protected readonly stats = computed<StatCard[]>(() => [
        createStatCard('Всего позиций', this.totalCount(), 'pi pi-box', 'success'),
        createStatCard('Мало', this.lowCount(), 'pi pi-exclamation-triangle', 'warning'),
        createStatCard('Закончилось', this.outCount(), 'pi pi-times-circle', 'danger'),
    ]);
}
