import { inject, Injectable, signal } from '@angular/core';
import { SupabaseService } from '@services/supabase.service';
import { MessageService } from 'primeng/api';
import { catchError, finalize, from, map, Observable, of, switchMap, tap } from 'rxjs';
import { Unit, UnitFormData } from '../models/unit.model';
import { mapUnitRow, UnitRow } from './units.mapper';

const UNIQUE_VIOLATION = '23505';

@Injectable({ providedIn: 'root' })
export class UnitsService {
    private readonly supabase = inject(SupabaseService).client;
    private readonly messageService = inject(MessageService);

    private readonly _units = signal<Unit[]>([]);
    readonly units = this._units.asReadonly();

    private readonly _loading = signal(false);
    readonly loading = this._loading.asReadonly();

    constructor() {
        this.loadUnits().subscribe();
    }

    loadUnits(): Observable<Unit[]> {
        this._loading.set(true);

        return from(this.supabase.from('units').select('*').order('name', { ascending: true })).pipe(
            map(({ data, error }) => {
                if (error) throw error;
                return ((data ?? []) as UnitRow[]).map(mapUnitRow);
            }),
            tap((units) => this._units.set(units)),
            catchError((error: unknown) => {
                this.handleError('Ошибка загрузки единиц измерения', error);
                this._units.set([]);
                return of([]);
            }),
            finalize(() => this._loading.set(false)),
        );
    }

    addUnit(data: UnitFormData): Observable<Unit | null> {
        const name = data.name.trim();
        const abbreviation = data.abbreviation.trim();
        if (!name || !abbreviation) return of(null);

        return from(this.supabase.from('units').insert({ name, abbreviation }).select().single()).pipe(
            map(({ data: row, error }) => {
                if (error) throw error;
                return mapUnitRow(row as UnitRow);
            }),
            tap((unit) =>
                this._units.update((current) => [...current, unit].sort((a, b) => a.name.localeCompare(b.name, 'ru'))),
            ),
            tap(() => this.messageService.add({ severity: 'success', summary: 'Единица измерения добавлена' })),
            catchError((error: unknown) => {
                const detail =
                    this.errorCode(error) === UNIQUE_VIOLATION ? 'Такая единица измерения уже есть' : undefined;
                this.handleError('Ошибка добавления единицы измерения', error, detail);
                return of(null);
            }),
        );
    }

    /**
     * Удаление единицы измерения. Запрещено, если она уже указана у продукта
     * в холодильнике (`fridge.unit`), — иначе продукт останется без единицы.
     */
    deleteUnit(unit: Unit): Observable<boolean> {
        return from(
            this.supabase.from('fridge').select('id', { count: 'exact', head: true }).eq('unit', unit.abbreviation),
        ).pipe(
            switchMap(({ count, error }) => {
                if (error) throw error;
                if ((count ?? 0) > 0) {
                    this.messageService.add({
                        severity: 'error',
                        summary: 'Единица используется в продуктах',
                        detail: `«${unit.abbreviation}» указана у продуктов в холодильнике — сначала измените их`,
                    });
                    return of(false);
                }

                return from(this.supabase.from('units').delete().eq('id', unit.id)).pipe(
                    map(({ error: deleteError }) => {
                        if (deleteError) throw deleteError;
                        return true;
                    }),
                    tap(() => this._units.update((current) => current.filter((u) => u.id !== unit.id))),
                    tap(() => this.messageService.add({ severity: 'success', summary: 'Единица измерения удалена' })),
                    catchError((deleteError: unknown) => {
                        this.handleError('Ошибка удаления единицы измерения', deleteError);
                        return of(false);
                    }),
                );
            }),
            catchError((error: unknown) => {
                this.handleError('Ошибка проверки единицы измерения', error);
                return of(false);
            }),
        );
    }

    private errorCode(error: unknown): string | null {
        if (typeof error === 'object' && error !== null && 'code' in error) {
            return String((error as { code: unknown }).code);
        }
        return null;
    }

    private errorMessage(error: unknown): string {
        if (typeof error === 'object' && error !== null) {
            const code = this.errorCode(error);
            if (code === 'PGRST205' || code === '42P01') {
                return 'Не создана таблица units — выполните миграцию supabase/migrations/20250102000000_units_dictionary.sql';
            }
            if ('message' in error) {
                return String((error as { message: unknown }).message);
            }
        }
        return String(error);
    }

    private handleError(summary: string, error: unknown, detail?: string): void {
        this.messageService.add({ severity: 'error', summary, detail: detail ?? this.errorMessage(error) });
    }
}
