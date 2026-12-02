import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { providePrimeNG } from 'primeng/config';
import { DatePickerModule } from 'primeng/datepicker';
import { RUSSIAN_TRANSLATION } from './ru-translation';

@Component({
    imports: [DatePickerModule, FormsModule],
    template: `<p-datepicker [inline]="true" [ngModel]="date" />`,
})
class DatepickerHostComponent {
    // 26 ноября 2026 — проверяем, что и месяц, и день недели приходят из translation
    protected readonly date = new Date(2026, 10, 26);
}

describe('RUSSIAN_TRANSLATION', () => {
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DatepickerHostComponent],
            providers: [providePrimeNG({ translation: RUSSIAN_TRANSLATION })],
        }).compileComponents();
    });

    it('локализует календарь p-datepicker на русский', () => {
        const fixture = TestBed.createComponent(DatepickerHostComponent);
        fixture.detectChanges();

        const text = (fixture.nativeElement as HTMLElement).textContent ?? '';

        expect(text).toContain('Ноябрь');
        // дни недели идут из dayNamesMin: Пн Вт Ср Чт Пт Сб Вс (колонка «Нед» — только при [showWeek])
        expect(text).toContain('Пн');
        expect(text).toContain('Вс');
        expect(text).not.toContain('November');
        expect(text).not.toContain('Sun');
    });

    it('задаёт российский формат даты и неделю с понедельника', () => {
        expect(RUSSIAN_TRANSLATION.dateFormat).toBe('dd.mm.yy');
        expect(RUSSIAN_TRANSLATION.firstDayOfWeek).toBe(1);
        expect(RUSSIAN_TRANSLATION.monthNames).toHaveLength(12);
        expect(RUSSIAN_TRANSLATION.dayNamesMin).toHaveLength(7);
    });
});
