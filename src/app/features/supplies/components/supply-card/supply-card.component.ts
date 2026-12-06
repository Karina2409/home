import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Supply } from '@supplies/index';
import { getSupplyStatusView } from '../../utils/supply-status.util';

/** Событие кнопки «три точки»: попап-меню живёт на странице списка. */
export interface SupplyMenuEvent {
    event: Event;
    supply: Supply;
}

@Component({
    selector: 'app-supply-card',
    imports: [RouterLink],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './supply-card.component.html',
    styleUrl: './supply-card.component.scss',
})
export class SupplyCardComponent {
    supply = input.required<Supply>();

    increment = output<string>();
    decrement = output<string>();
    menu = output<SupplyMenuEvent>();

    /** Статус в строке под чертой — иконка + текст без фона, как в карточке продукта. */
    protected readonly statusView = computed(() => getSupplyStatusView(this.supply().status));

    /** Кнопка «−» доступна, пока количество больше нуля (0 = «закончилось»). */
    protected canDecrease(): boolean {
        return this.supply().quantity > 0;
    }

    protected onIncrement(): void {
        this.increment.emit(this.supply().id);
    }

    protected onDecrement(): void {
        this.decrement.emit(this.supply().id);
    }

    protected onMenu(event: Event): void {
        this.menu.emit({ event, supply: this.supply() });
    }
}
