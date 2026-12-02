import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
    model,
    output,
    signal,
    untracked,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FridgeItem, FridgeItemFormData, FridgeService } from '@features/fridge';
import { UnitsService } from '@features/settings';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';

/** Данные, которые форма отдаёт наружу: `id === null` — создание нового продукта. */
export interface FridgeFormSubmit {
    id: string | null;
    data: FridgeItemFormData;
}

/** Запасной набор обозначений, пока справочник единиц пуст или недоступен. */
const FALLBACK_UNITS = ['шт', 'г', 'кг', 'мл', 'л', 'уп', 'пач'];

/** Ограничения на фото продукта (AGENTS §4.5): только изображения, ≤ 5 МБ. */
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** `YYYY-MM-DD` из БД → локальная дата без сдвига часового пояса. */
function parseDateOnly(value: string): Date {
    return new Date(`${value}T00:00:00`);
}

/** Локальная дата → `YYYY-MM-DD` (колонка `date` в БД), без пересчёта в UTC. */
function toDateOnly(value: Date): string {
    const month = `${value.getMonth() + 1}`.padStart(2, '0');
    const day = `${value.getDate()}`.padStart(2, '0');

    return `${value.getFullYear()}-${month}-${day}`;
}

@Component({
    selector: 'app-fridge-form',
    imports: [
        ReactiveFormsModule,
        DialogModule,
        ButtonModule,
        InputTextModule,
        InputNumberModule,
        SelectModule,
        DatePickerModule,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './fridge-form.component.html',
    styleUrl: './fridge-form.component.scss',
})
export class FridgeFormComponent {
    private readonly fb = inject(FormBuilder);
    private readonly fridgeService = inject(FridgeService);
    private readonly unitsService = inject(UnitsService);

    /** Видимость диалога: два way binding на компоненте-хосте. */
    readonly visible = model(false);

    /** Продукт для редактирования; `null` — создание нового. */
    readonly item = input<FridgeItem | null>(null);

    readonly save = output<FridgeFormSubmit>();

    protected readonly uploading = signal(false);
    protected readonly photoError = signal<string | null>(null);
    protected readonly isEdit = computed(() => !!this.item());

    /** Справочник единиц измерения (Настройки → Справочники → Единицы измерения). */
    protected readonly unitOptions = computed(() => {
        const options = this.unitsService.units().map((unit) => ({
            label: `${unit.name} (${unit.abbreviation})`,
            value: unit.abbreviation,
        }));

        return options.length > 0
            ? options
            : FALLBACK_UNITS.map((abbreviation) => ({ label: abbreviation, value: abbreviation }));
    });

    protected readonly form = this.fb.group({
        productName: ['', Validators.required],
        photoUrl: [''],
        quantity: [1, [Validators.required, Validators.min(0)]],
        unit: ['шт', Validators.required],
        expirationDate: [null as Date | null, Validators.required],
    });

    constructor() {
        // Форму наполняем при каждом открытии диалога, а не по OnChanges:
        // так она не «залипает» с данными прошлого продукта.
        effect(() => {
            const isOpen = this.visible();
            const item = this.item();
            if (!isOpen) return;

            this.photoError.set(null);

            if (item) {
                this.form.reset({
                    productName: item.productName,
                    photoUrl: item.photoUrl ?? '',
                    quantity: item.quantity,
                    unit: item.unit,
                    expirationDate: parseDateOnly(item.expirationDate),
                });
            } else {
                this.form.reset({
                    productName: '',
                    photoUrl: '',
                    quantity: 1,
                    unit: untracked(() => this.defaultUnit()),
                    expirationDate: null,
                });
            }
        });
    }

    /** Загрузка фото с устройства в Supabase Storage; в БД пишется публичный URL. */
    onFileSelected(event: Event): void {
        const input = event.target as HTMLInputElement;
        const file = input.files?.[0];
        if (!file) return;

        this.photoError.set(null);

        if (!file.type.startsWith('image/')) {
            this.photoError.set('Можно загрузить только изображение');
            input.value = '';
            return;
        }

        if (file.size > MAX_PHOTO_BYTES) {
            this.photoError.set('Файл больше 5 МБ — выберите изображение поменьше');
            input.value = '';
            return;
        }

        this.uploading.set(true);
        this.fridgeService.uploadPhoto(file).subscribe((url) => {
            this.uploading.set(false);
            input.value = '';
            if (url) {
                this.form.patchValue({ photoUrl: url });
                this.form.markAsDirty();
            } else {
                this.photoError.set('Не удалось загрузить фото — попробуйте ещё раз');
            }
        });
    }

    /** Закрытие диалога: крестик, Esc, клик по маске — все события ведут сюда. */
    onVisibleChange(visible: boolean): void {
        this.visible.set(visible);
    }

    onCancel(): void {
        this.visible.set(false);
    }

    onSubmit(): void {
        if (this.form.invalid) return;

        const expirationDate = this.form.value.expirationDate;
        if (!expirationDate) return;

        const data: FridgeItemFormData = {
            productName: (this.form.value.productName ?? '').trim(),
            photoUrl: this.form.value.photoUrl || null,
            quantity: this.form.value.quantity ?? 1,
            unit: this.form.value.unit ?? 'шт',
            expirationDate: toDateOnly(expirationDate),
        };

        this.save.emit({ id: this.item()?.id ?? null, data });
    }

    private defaultUnit(): string {
        return this.unitOptions()[0]?.value ?? 'шт';
    }
}
