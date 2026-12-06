import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { SupplyCardComponent, SupplyMenuEvent } from '@supplies/components/supply-card/supply-card.component';
import { SupplyFormComponent } from '@supplies/components/supply-form/supply-form.component';
import { SupplyStatsComponent } from '@supplies/components/supply-stats/supply-stats.component';
import { ConfirmationService, MenuItem, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { Menu, MenuModule } from 'primeng/menu';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ToastModule } from 'primeng/toast';
import { SupplyService } from './data/supplies.service';
import { Supply, SupplyFormData } from './models/supply.model';

@Component({
    selector: 'app-supplies-page',
    standalone: true,
    imports: [
        FormsModule,
        InputTextModule,
        IconFieldModule,
        InputIconModule,
        ButtonModule,
        ConfirmDialogModule,
        MenuModule,
        ProgressSpinnerModule,
        ToastModule,
        SupplyStatsComponent,
        SupplyCardComponent,
        SupplyFormComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [ConfirmationService],
    templateUrl: './supplies-page.component.html',
    styleUrl: './supplies-page.component.scss',
})
export class SuppliesPageComponent {
    private readonly supplyService = inject(SupplyService);
    private readonly destroyRef = inject(DestroyRef);
    private readonly confirmationService = inject(ConfirmationService);
    private readonly messageService = inject(MessageService);

    /** Попап-меню «три точки» в правом верхнем углу карточки. */
    private readonly itemMenu = viewChild<Menu>('itemMenu');

    protected readonly searchQuery = signal('');
    protected readonly dialogVisible = signal(false);
    protected readonly selectedSupply = signal<Supply | null>(null);

    /** Пункты меню выбранной карточки: изменяются при каждом открытии. */
    protected readonly menuItems = signal<MenuItem[]>([]);

    protected readonly loading = this.supplyService.loading;

    protected readonly totalCount = computed(() => this.supplyService.supplies().length);
    protected readonly lowCount = computed(
        () => this.supplyService.supplies().filter((s) => s.status === 'low').length,
    );
    protected readonly outCount = computed(
        () => this.supplyService.supplies().filter((s) => s.status === 'out').length,
    );

    protected readonly filteredSupplies = computed(() => {
        const query = this.searchQuery().toLowerCase().trim();
        if (!query) return this.supplyService.supplies();
        return this.supplyService
            .supplies()
            .filter(
                (s) =>
                    s.name.toLowerCase().includes(query) ||
                    s.category.toLowerCase().includes(query) ||
                    s.location.toLowerCase().includes(query),
            );
    });

    /** Меню «три точки»: изменить / удалить — как в карточке продукта. */
    protected openMenu(payload: SupplyMenuEvent): void {
        payload.event.stopPropagation();

        this.menuItems.set([
            {
                label: 'Изменить',
                icon: 'pi pi-pencil',
                command: () => this.openEditDialog(payload.supply),
            },
            {
                label: 'Удалить',
                icon: 'pi pi-trash',
                command: () => this.onDelete(payload.supply),
            },
        ]);

        this.itemMenu()?.toggle(payload.event);
    }

    protected openAddDialog(): void {
        this.selectedSupply.set(null);
        this.dialogVisible.set(true);
    }

    protected openEditDialog(supply: Supply): void {
        this.selectedSupply.set(supply);
        this.dialogVisible.set(true);
    }

    protected onIncrement(id: string): void {
        this.supplyService.updateQuantity(id, 1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }

    protected onDecrement(id: string): void {
        this.supplyService.updateQuantity(id, -1).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }

    protected onDelete(supply: Supply): void {
        this.confirmationService.confirm({
            message: `Вы уверены, что хотите удалить позицию «${supply.name}»?`,
            header: 'Подтверждение удаления',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonProps: { severity: 'danger' },
            acceptLabel: 'Удалить',
            rejectLabel: 'Отмена',
            accept: () => {
                this.supplyService
                    .deleteSupply(supply.id)
                    .pipe(takeUntilDestroyed(this.destroyRef))
                    .subscribe((success) => {
                        if (!success) return;

                        this.messageService.add({ severity: 'success', summary: 'Позиция удалена' });
                    });
            },
        });
    }

    protected onFormSubmit(data: SupplyFormData): void {
        const currentSelected = this.selectedSupply();
        const request$ = currentSelected
            ? this.supplyService.updateSupply(currentSelected.id, data)
            : this.supplyService.addSupply(data);

        request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((result) => {
            if (!result) return;

            this.dialogVisible.set(false);
            this.messageService.add({
                severity: 'success',
                summary: currentSelected ? 'Позиция обновлена' : 'Позиция добавлена',
            });
        });
    }
}
