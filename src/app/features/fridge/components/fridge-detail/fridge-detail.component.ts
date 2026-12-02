import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FridgeItem, FridgeService } from '@features/fridge';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ToastModule } from 'primeng/toast';
import { type FridgeStatusView, getFridgeStatusView } from '../../utils/fridge-status.util';
import { FridgeFormComponent, FridgeFormSubmit } from '../fridge-form/fridge-form.component';

@Component({
    selector: 'app-fridge-detail',
    imports: [
        RouterLink,
        ButtonModule,
        ConfirmDialogModule,
        ProgressSpinnerModule,
        ToastModule,
        DatePipe,
        FridgeFormComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [ConfirmationService],
    templateUrl: './fridge-detail.component.html',
    styleUrl: './fridge-detail.component.scss',
})
export class FridgeDetailComponent {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly fridgeService = inject(FridgeService);
    private readonly confirmationService = inject(ConfirmationService);
    private readonly messageService = inject(MessageService);

    /**
     * Продукт берём из сигнала сервиса, а не из снимка на OnInit: при перезагрузке
     * страницы карточки список ещё грузится, и компонент должен сам обновиться,
     * когда данные придут. Заодно карточка реагирует на изменение количества.
     */
    protected readonly item = computed(() => {
        const id = this.route.snapshot.paramMap.get('id');
        return id ? (this.fridgeService.items().find((i) => i.id === id) ?? null) : null;
    });

    protected readonly loading = this.fridgeService.loading;

    /** фото есть в БД, но картинка не загрузилась (битый URL) — показываем иконку. */
    protected readonly photoBroken = signal(false);

    /** Диалог редактирования продукта. */
    protected readonly dialogVisible = signal(false);

    protected hasPhoto(): boolean {
        const item = this.item();
        return !!item?.photoUrl && !this.photoBroken();
    }

    protected onPhotoError(): void {
        this.photoBroken.set(true);
    }

    /** Статус срока: иконка + текст без фона — как в карточке списка. */
    protected getStatusView(item: FridgeItem): FridgeStatusView {
        return getFridgeStatusView(item);
    }

    protected openEditDialog(): void {
        this.dialogVisible.set(true);
    }

    /** Сохранение из диалога: продукт обновится в сигнале сервиса, страница — сама. */
    protected onSave(event: FridgeFormSubmit): void {
        if (!event.id) return;

        this.fridgeService.updateItem(event.id, event.data).subscribe((result) => {
            if (!result) return;

            this.dialogVisible.set(false);
            this.messageService.add({ severity: 'success', summary: 'Продукт обновлён' });
        });
    }

    onDelete(): void {
        const item = this.item();
        if (!item) return;

        this.confirmationService.confirm({
            message: `Вы уверены, что хотите удалить продукт «${item.productName}»?`,
            header: 'Подтверждение удаления',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonProps: { severity: 'danger' },
            acceptLabel: 'Удалить',
            rejectLabel: 'Отмена',
            accept: () => {
                this.fridgeService.deleteItem(item.id).subscribe((success) => {
                    if (success) {
                        this.router.navigate(['/fridge']);
                    }
                });
            },
        });
    }
}
