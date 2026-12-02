import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialog } from 'primeng/confirmdialog';

/**
 * Диалог подтверждения стилизуется глобально в `styles.scss` через части PrimeNG
 * `.p-confirmdialog-accept-button` / `.p-confirmdialog-reject-button` (Tailwind-утилиты
 * к оверлею не применить). Если PrimeNG переименует части, стили молча перестанут
 * работать — этот тест ловит такой регресс.
 */
@Component({
    imports: [ConfirmDialog],
    template: `<p-confirmDialog />`,
    providers: [ConfirmationService],
})
class ConfirmHostComponent {}

describe('ConfirmDialog — точки стилизации кнопок', () => {
    it('вешает на кнопки части p-confirmdialog-accept-button / reject-button', async () => {
        const fixture = TestBed.createComponent(ConfirmHostComponent);
        // ConfirmationService объявлен в providers компонента-хоста, а не в TestBed.
        const confirmationService = fixture.debugElement.injector.get(ConfirmationService);

        fixture.detectChanges();
        confirmationService.confirm({
            header: 'Подтверждение удаления',
            message: 'Удалить?',
            acceptLabel: 'Удалить',
            rejectLabel: 'Отмена',
            accept: () => undefined,
            reject: () => undefined,
        });
        fixture.detectChanges();
        await fixture.whenStable();

        const accept = document.querySelector('.p-button.p-confirmdialog-accept-button');
        const reject = document.querySelector('.p-button.p-confirmdialog-reject-button');

        expect(accept).not.toBeNull();
        expect(reject).not.toBeNull();
        expect(accept?.textContent?.trim()).toBe('Удалить');
        expect(reject?.textContent?.trim()).toBe('Отмена');
    });
});
