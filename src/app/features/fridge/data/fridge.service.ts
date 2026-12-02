import { inject, Injectable, signal } from '@angular/core';
import { environment } from '@core/environments/environment';
import { SupabaseService } from '@services/supabase.service';
import { MessageService } from 'primeng/api';
import { catchError, finalize, from, map, Observable, of, tap } from 'rxjs';
import { FridgeItem, FridgeItemFormData } from '../models/fridge.model';
import { FridgeRow, mapFridgeRow, mapFridgeToRow } from './fridge.mapper';

/** Bucket Supabase Storage для фото (публичный, AGENTS §4.5). */
const PHOTO_BUCKET = environment.storage.photoBucket;

@Injectable({ providedIn: 'root' })
export class FridgeService {
    private readonly supabase = inject(SupabaseService).client;
    private readonly messageService = inject(MessageService);

    private readonly _items = signal<FridgeItem[]>([]);
    readonly items = this._items.asReadonly();

    private readonly _loading = signal(false);
    readonly loading = this._loading.asReadonly();

    constructor() {
        this.loadItems().subscribe();
    }

    loadItems(): Observable<FridgeItem[]> {
        this._loading.set(true);

        return from(this.supabase.from('fridge').select('*').order('expiration_date', { ascending: true })).pipe(
            map(({ data, error }) => {
                if (error) throw error;
                return ((data ?? []) as FridgeRow[]).map(mapFridgeRow);
            }),
            tap((items) => this._items.set(items)),
            catchError((err) => {
                this.handleError('Ошибка загрузки продуктов', err);
                this._items.set([]);
                return of([]);
            }),
            finalize(() => this._loading.set(false)),
        );
    }

    getItemById(id: string): FridgeItem | undefined {
        return this._items().find((i) => i.id === id);
    }

    addItem(data: FridgeItemFormData): Observable<FridgeItem | null> {
        const row = mapFridgeToRow(data);

        return from(this.supabase.from('fridge').insert(row).select().single()).pipe(
            map(({ data: created, error }) => {
                if (error) throw error;
                return mapFridgeRow(created as FridgeRow);
            }),
            tap((item) => this._items.update((current) => [item, ...current])),
            catchError((err) => {
                this.handleError('Ошибка добавления продукта', err);
                return of(null);
            }),
        );
    }

    updateItem(id: string, data: FridgeItemFormData): Observable<FridgeItem | null> {
        const row = mapFridgeToRow(data);

        return from(this.supabase.from('fridge').update(row).eq('id', id).select().single()).pipe(
            map(({ data: updated, error }) => {
                if (error) throw error;
                return mapFridgeRow(updated as FridgeRow);
            }),
            tap((updated) => this._items.update((current) => current.map((i) => (i.id === id ? updated : i)))),
            catchError((err) => {
                this.handleError('Ошибка обновления продукта', err);
                return of(null);
            }),
        );
    }

    /**
     * Меняет только количество — используется быстрыми кнопками «−/+» в карточке
     * продукта. Допускается 0 («закончилось») и дробные значения (0.5 кг)
     * (БД: CHECK quantity >= 0).
     */
    updateQuantity(id: string, quantity: number): Observable<FridgeItem | null> {
        const next = Math.max(0, Math.round(quantity * 100) / 100);

        return from(this.supabase.from('fridge').update({ quantity: next }).eq('id', id).select().single()).pipe(
            map(({ data: updated, error }) => {
                if (error) throw error;
                return mapFridgeRow(updated as FridgeRow);
            }),
            tap((updated) => this._items.update((current) => current.map((i) => (i.id === id ? updated : i)))),
            catchError((err) => {
                this.handleError('Ошибка изменения количества', err);
                return of(null);
            }),
        );
    }

    deleteItem(id: string): Observable<boolean> {
        return from(this.supabase.from('fridge').delete().eq('id', id)).pipe(
            map(({ error }) => {
                if (error) throw error;
                return true;
            }),
            tap(() => this._items.update((current) => current.filter((i) => i.id !== id))),
            catchError((err) => {
                this.handleError('Ошибка удаления продукта', err);
                return of(false);
            }),
        );
    }

    /**
     * Загружает файл в Supabase Storage (bucket `photos`) и возвращает публичный URL.
     * Путь: `fridge/<uuid>.<ext>` (AGENTS §4.5).
     */
    uploadPhoto(file: File): Observable<string | null> {
        const extension = file.name.split('.').pop()?.toLowerCase() ?? 'jpg';
        const path = `fridge/${crypto.randomUUID()}.${extension}`;
        const bucket = this.supabase.storage.from(PHOTO_BUCKET);

        return from(bucket.upload(path, file, { contentType: file.type, upsert: false })).pipe(
            map(({ error }) => {
                if (error) throw error;
                return bucket.getPublicUrl(path).data.publicUrl;
            }),
            catchError((err) => {
                this.handleError('Ошибка загрузки фото', err);
                return of(null);
            }),
        );
    }

    private handleError(message: string, error: unknown): void {
        this.messageService.add({ severity: 'error', summary: message, detail: this.errorMessage(error) });
    }

    private errorMessage(error: unknown): string {
        if (typeof error === 'object' && error !== null) {
            const code = 'code' in error ? String((error as { code: unknown }).code) : '';
            if (code === 'NoSuchBucket') {
                return 'Не создан bucket для фото — выполните миграцию supabase/migrations/20250103000000_photos_bucket.sql';
            }
            if ('message' in error) {
                return String((error as { message: unknown }).message);
            }
        }
        return String(error);
    }
}
