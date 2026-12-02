import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { StatCard } from './stat-card.model';

/**
 * Полоса статистики: на мобильном три карточки в одну строку, с `sm` — просторнее.
 * Одинаковая для «Продуктов» и «Запасов», чтобы иконки и цвета не разъезжались.
 */
@Component({
    selector: 'app-stat-cards',
    imports: [],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './stat-cards.component.html',
})
export class StatCardsComponent {
    readonly cards = input.required<readonly StatCard[]>();
}
