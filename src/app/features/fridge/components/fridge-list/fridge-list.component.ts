import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { FridgeItem, FridgeItemStatus, FridgeService } from '@features/fridge';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { Menu, MenuModule } from 'primeng/menu';
import { MultiSelectModule } from 'primeng/multiselect';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ToastModule } from 'primeng/toast';
import {
    countFinishedFridgeItems,
    countFridgeItemsByStatus,
    FRIDGE_URGENT_STATUSES,
    type FridgeStatusView,
    getFridgeStatusView,
    isFridgeItemFinished,
} from '../../utils/fridge-status.util';
import { FridgeFormComponent, FridgeFormSubmit } from '../fridge-form/fridge-form.component';
import { FridgeStatsComponent } from '../fridge-stats/fridge-stats.component';

@Component({
    selector: 'app-fridge-list',
    imports: [
        RouterLink,
        FormsModule,
        DatePipe,
        ButtonModule,
        ConfirmDialogModule,
        InputTextModule,
        IconFieldModule,
        InputIconModule,
        MenuModule,
        MultiSelectModule,
        ProgressSpinnerModule,
        ToastModule,
        FridgeFormComponent,
        FridgeStatsComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [ConfirmationService],
    templateUrl: './fridge-list.component.html',
    styleUrl: './fridge-list.component.scss',
})
export class FridgeListComponent {
    protected readonly fridgeService = inject(FridgeService);
    private readonly confirmationService = inject(ConfirmationService);
    private readonly messageService = inject(MessageService);

    /** Попап-меню «три точки» в правом верхнем углу карточки. */
    private readonly itemMenu = viewChild<Menu>('itemMenu');

    protected readonly searchQuery = signal('');
    /** Фильтр по статусу — множественный выбор (README §5.2); пусто = все. */
    protected readonly statusFilter = signal<FridgeItemStatus[]>([]);
    protected readonly pendingItemId = signal<string | null>(null);

    /** Диалог создания/редактирования продукта. */
    protected readonly dialogVisible = signal(false);
    protected readonly editingItem = signal<FridgeItem | null>(null);

    /** Пункты меню выбранной карточки: изменяются при каждом открытии. */
    protected readonly menuItems = signal<MenuItem[]>([]);

    /** id продуктов, у которых фото не загрузилось (битый URL) — показываем иконку. */
    private readonly brokenPhotos = signal<ReadonlySet<string>>(new Set());

    protected readonly loading = this.fridgeService.loading;

    /** Аналитика по срокам — считается по всему списку, а не по отфильтрованному. */
    protected readonly totalCount = computed(() => this.fridgeService.items().length);
    protected readonly expiringCount = computed(() =>
        countFridgeItemsByStatus(
            this.fridgeService.items().filter((item) => !isFridgeItemFinished(item)),
            FRIDGE_URGENT_STATUSES,
        ),
    );
    /** «Закончилось» = количество 0, а не истёкший срок годности. */
    protected readonly finishedCount = computed(() => countFinishedFridgeItems(this.fridgeService.items()));

    protected readonly statusOptions: { label: string; value: FridgeItemStatus }[] = [
        { label: 'Просрочено', value: 'expired' },
        { label: 'Истекает сегодня', value: 'expiring_today' },
        { label: 'Истекает скоро', value: 'expiring_soon' },
        { label: 'Срок в порядке', value: 'ok' },
    ];

    protected readonly filteredItems = computed(() => {
        let result = this.fridgeService.items();
        const query = this.searchQuery().toLowerCase().trim();
        if (query) {
            result = result.filter((i) => i.productName.toLowerCase().includes(query));
        }
        const statuses = this.statusFilter();
        if (statuses.length > 0) {
            result = result.filter((i) => statuses.includes(i.status));
        }
        return result;
    });

    /** Иконка + текст статуса для строки под чертой (без фона). */
    protected getStatusView(item: FridgeItem): FridgeStatusView {
        return getFridgeStatusView(item);
    }

    /** Продукт закончился (количество 0) — карточка приглушается. */
    protected isFinished(item: FridgeItem): boolean {
        return isFridgeItemFinished(item);
    }

    /** Миниатюра показывается, только если URL есть и картинка реально загрузилась. */
    protected hasPhoto(item: FridgeItem): boolean {
        return !!item.photoUrl && !this.brokenPhotos().has(item.id);
    }

    protected onPhotoError(item: FridgeItem): void {
        this.brokenPhotos.update((current) => new Set(current).add(item.id));
    }

    /** Меню «три точки»: измененить / удалить. */
    protected openMenu(event: Event, item: FridgeItem): void {
        event.stopPropagation();

        this.menuItems.set([
            {
                label: 'Изменить',
                icon: 'pi pi-pencil',
                command: () => this.openEditDialog(item),
            },
            {
                label: 'Удалить',
                icon: 'pi pi-trash',
                command: () => this.onDelete(item),
            },
        ]);

        this.itemMenu()?.toggle(event);
    }

    /** Кнопка «−» доступна, пока количество больше нуля (0 = «закончилось»). */
    protected canDecrease(item: FridgeItem): boolean {
        return item.quantity > 0 && this.pendingItemId() !== item.id;
    }

    protected changeQuantity(item: FridgeItem, delta: number): void {
        if (this.pendingItemId() === item.id) return;

        const next = Math.round((item.quantity + delta) * 100) / 100;
        if (next < 0) return;

        this.pendingItemId.set(item.id);
        this.fridgeService.updateQuantity(item.id, next).subscribe(() => this.pendingItemId.set(null));
    }

    protected openAddDialog(): void {
        this.editingItem.set(null);
        this.dialogVisible.set(true);
    }

    protected openEditDialog(item: FridgeItem): void {
        this.editingItem.set(item);
        this.dialogVisible.set(true);
    }

    /** Сохранение из диалога: id есть — обновление, иначе создание. */
    protected onSave(event: FridgeFormSubmit): void {
        const request$ = event.id
            ? this.fridgeService.updateItem(event.id, event.data)
            : this.fridgeService.addItem(event.data);

        request$.subscribe((result) => {
            if (!result) return;

            this.dialogVisible.set(false);
            this.messageService.add({
                severity: 'success',
                summary: event.id ? 'Продукт обновлён' : 'Продукт добавлен',
            });
        });
    }

    protected onDelete(item: FridgeItem): void {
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
                        this.messageService.add({ severity: 'success', summary: 'Продукт удалён' });
                    }
                });
            },
        });
    }
}
