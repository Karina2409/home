import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { SettingsService, ThemeMode, Unit, UnitsService, VisibleTab } from '@features/settings';
import { ThemeService } from '@services/theme.service';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DividerModule } from 'primeng/divider';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ToastModule } from 'primeng/toast';
import { ToggleSwitchModule } from 'primeng/toggleswitch';

@Component({
    selector: 'app-settings-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        ButtonModule,
        CheckboxModule,
        ConfirmDialogModule,
        DividerModule,
        InputTextModule,
        ToggleSwitchModule,
        ProgressSpinnerModule,
        SelectButtonModule,
        ToastModule,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    providers: [ConfirmationService],
    templateUrl: './settings-page.component.html',
})
export class SettingsPageComponent {
    private readonly settingsService = inject(SettingsService);
    private readonly themeService = inject(ThemeService);
    private readonly unitsService = inject(UnitsService);
    private readonly confirmationService = inject(ConfirmationService);
    private readonly fb = inject(FormBuilder);

    protected readonly settings = this.settingsService.settings;
    protected readonly loading = this.settingsService.loading;

    protected readonly units = this.unitsService.units;
    protected readonly unitsLoading = this.unitsService.loading;

    protected readonly unitForm = this.fb.nonNullable.group({
        name: ['', [Validators.required, Validators.maxLength(40)]],
        abbreviation: ['', [Validators.required, Validators.maxLength(10)]],
    });

    protected readonly themeOptions = [
        { label: 'Светлая', value: ThemeMode.Light },
        { label: 'Тёмная', value: ThemeMode.Dark },
        { label: 'Системная', value: ThemeMode.System },
    ];

    protected readonly allTabs: VisibleTab[] = [
        'dishes',
        'fridge',
        'supplies',
        'tasks',
        'cleaning',
        'novelties',
        'firstaid',
        'couples',
        'randomizer',
    ];

    protected readonly tabLabels: Record<VisibleTab, string> = {
        dishes: 'Блюда',
        fridge: 'Продукты',
        supplies: 'Запасы',
        tasks: 'Задания',
        cleaning: 'Уборка',
        novelties: 'Новинки',
        firstaid: 'Аптечка',
        couples: 'Вопросы пары',
        randomizer: 'Рандомайзер',
    };

    protected readonly theme = computed(() => this.settings()?.theme ?? this.themeService.mode() ?? ThemeMode.System);
    protected readonly pushEnabled = computed(() => this.settings()?.pushEnabled ?? false);
    protected readonly visibleTabs = computed(() => this.settings()?.visibleTabs ?? []);

    onThemeChange(mode: ThemeMode): void {
        this.themeService.setMode(mode);
        this.settingsService.updateSettings({ theme: mode }).subscribe();
    }

    onPushToggle(enabled: boolean): void {
        this.settingsService.updateSettings({ pushEnabled: enabled }).subscribe();
    }

    onTabToggle(tab: VisibleTab, checked: boolean): void {
        const current = this.visibleTabs();
        const updated = checked ? [...current, tab] : current.filter((t) => t !== tab);
        if (updated.length > 0) {
            this.settingsService.updateSettings({ visibleTabs: updated }).subscribe();
        }
    }

    isTabVisible(tab: VisibleTab): boolean {
        return this.visibleTabs().includes(tab);
    }

    onAddUnit(): void {
        if (this.unitForm.invalid) return;

        this.unitsService.addUnit(this.unitForm.getRawValue()).subscribe((unit) => {
            if (unit) {
                this.unitForm.reset({ name: '', abbreviation: '' });
            }
        });
    }

    onDeleteUnit(unit: Unit): void {
        this.confirmationService.confirm({
            message: `Удалить единицу измерения «${unit.name} (${unit.abbreviation})»?`,
            header: 'Подтверждение удаления',
            icon: 'pi pi-exclamation-triangle',
            acceptButtonProps: { severity: 'danger' },
            accept: () => this.unitsService.deleteUnit(unit).subscribe(),
        });
    }
}
