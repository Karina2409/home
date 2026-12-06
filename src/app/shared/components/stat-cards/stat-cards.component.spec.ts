import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FridgeStatsComponent } from '@features/fridge/components/fridge-stats/fridge-stats.component';
import { SupplyStatsComponent } from '@supplies/components/supply-stats/supply-stats.component';

@Component({
    imports: [SupplyStatsComponent],
    template: `<app-supply-stats [totalCount]="5" [lowCount]="2" [outCount]="1" />`,
})
class SuppliesHostComponent {}

@Component({
    imports: [FridgeStatsComponent],
    template: `<app-fridge-stats [totalCount]="5" [expiringCount]="2" [finishedCount]="1" />`,
})
class FridgeHostComponent {}

function readStatStrip<T>(component: new () => T): { icons: string[]; tiles: string[] } {
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const icons = Array.from(host.querySelectorAll('i.pi'));

    // Плитка иконки — родитель самой иконки
    return {
        icons: icons.map((icon) => icon.className.trim()),
        tiles: icons.map((icon) => (icon.parentElement as HTMLElement).className),
    };
}

/**
 * Иконки и цвета статистики обязаны совпадать на «Продуктах» и «Запасах»:
 * обе страницы рендерятся общим `app-stat-cards`.
 */
describe('StatCardsComponent', () => {
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [SuppliesHostComponent, FridgeHostComponent],
        }).compileComponents();
    });

    it('на «Запасах» и «Продуктах» одинаковые иконки', () => {
        const supplies = readStatStrip(SuppliesHostComponent);
        const fridge = readStatStrip(FridgeHostComponent);

        expect(supplies.icons).toEqual(['pi pi-box', 'pi pi-exclamation-triangle', 'pi pi-times-circle']);
        expect(fridge.icons).toEqual(supplies.icons);
    });

    it('использует приглушённые тона проекта: success, warning, danger', () => {
        for (const { tiles } of [readStatStrip(SuppliesHostComponent), readStatStrip(FridgeHostComponent)]) {
            expect(tiles[0]).toContain('text-stat-success');
            expect(tiles[1]).toContain('text-stat-warning');
            expect(tiles[2]).toContain('text-stat-danger');
            // геометрия плитки не должна теряться из-за биндинга [class] (AGENTS §3.2)
            expect(tiles[0]).toContain('rounded-xl');
        }
    });

    it('на мобильном рисует три карточки в одну строку', () => {
        const fixture = TestBed.createComponent(SuppliesHostComponent);
        fixture.detectChanges();

        const grid = (fixture.nativeElement as HTMLElement).querySelector('div.mb-6') as HTMLElement;
        expect(grid.className).toContain('grid-cols-3');
    });
});
