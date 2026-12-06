import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ToastModule } from 'primeng/toast';
import { SupplyService } from '../../data/supplies.service';
import { Supply, SupplyFormData } from '../../models/supply.model';
import { getSupplyStatusView, type SupplyStatusView } from '../../utils/supply-status.util';
import { SupplyFormComponent } from '../supply-form/supply-form.component';

@Component({
    selector: 'app-supply-detail',
    imports: [
        RouterLink,
        ButtonModule,
        ConfirmDialogModule,
        ProgressSpinnerModule,
        ToastModule,
        DatePipe,
        SupplyFormComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [ConfirmationService],
    templateUrl: './supply-detail.component.html',
    styleUrl: './supply-detail.component.scss',
})
export class SupplyDetailComponent {
    private readonly route = inject(ActivatedRoute);
    private readonly router = inject(Router);
    private readonly supplyService = inject(SupplyService);
    private readonly confirmationService = inject(ConfirmationService);
    private readonly messageService = inject(MessageService);

    /**
     * Позиция берётся из сигнала сервиса, а не из снимка на OnInit: при перезагрузке
     * страницы список ещё грузится, и карточка должна обновиться сама, когда данные
     * придут. Заодно страница реагирует на изменение количества и правку из диалога.
     */
    protected readonly item = computed(() => {
        const id = this.route.snapshot.paramMap.get('id');
        return id ? (this.supplyService.supplies().find((s) => s.id === id) ?? null) : null;
    });

    protected readonly loading = this.supplyService.loading;

    /** Диалог редактирования позиции. */
    protected readonly dialogVisible = signal(false);

    /** Статус запаса: иконка + текст без фона — как в карточке списка. */
    protected getStatusView(supply: Supply): SupplyStatusView {
        return getSupplyStatusView(supply.status);
    }

    protected openEditDialog(): void {
        this.dialogVisible.set(true);
    }

    /** Сохранение из диалога: позиция обновится в сигнале сервиса, страница — сама. */
    protected onSave(data: SupplyFormData): void {
        const item = this.item();
        if (!item) return;

        this.supplyService.updateSupply(item.id, data).subscribe((result) => {
            if (!result) return;

            this.dialogVisible.set(false);
            this.messageService.add({ severity: 'success', summary: 'Позиция обновлена' });
        });
    }

    protected onDelete(): void {
        const item = this.item();
        if (!item) return;

        this.confirmationService.confirm({
            message: `Вы уверены, что хотите удалить позицию «${item.name}»?`,
            header: 'Подтверждение удаления',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonProps: { severity: 'danger' },
            acceptLabel: 'Удалить',
            rejectLabel: 'Отмена',
            accept: () => {
                this.supplyService.deleteSupply(item.id).subscribe((success) => {
                    if (success) {
                        this.router.navigate(['/supplies']);
                    }
                });
            },
        });
    }
}
