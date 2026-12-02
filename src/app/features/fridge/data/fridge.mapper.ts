import { FridgeItem, FridgeItemFormData } from '@features/fridge';
import { calculateFridgeStatus } from '../utils/fridge-status.util';

/** Строка таблицы public.fridge — snake_case, ровно как в БД. */
export interface FridgeRow {
    id: string;
    product_name: string;
    photo_url: string | null;
    quantity: number;
    unit: string;
    expiration_date: string;
    created_at: string;
    updated_at: string;
}

/** Данные формы → колонки БД. */
export type FridgeWriteRow = Pick<FridgeRow, 'product_name' | 'photo_url' | 'quantity' | 'unit' | 'expiration_date'>;

export function mapFridgeRow(row: FridgeRow): FridgeItem {
    return {
        id: row.id,
        productName: row.product_name,
        photoUrl: row.photo_url ?? null,
        quantity: Number(row.quantity),
        unit: row.unit,
        expirationDate: row.expiration_date,
        status: calculateFridgeStatus(row.expiration_date),
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

export function mapFridgeToRow(data: FridgeItemFormData): FridgeWriteRow {
    return {
        product_name: data.productName,
        photo_url: data.photoUrl,
        quantity: data.quantity,
        unit: data.unit,
        expiration_date: data.expirationDate,
    };
}
