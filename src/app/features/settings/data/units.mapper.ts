import { Unit } from '../models/unit.model';

/** Строка таблицы public.units — snake_case, ровно как в БД. */
export interface UnitRow {
    id: string;
    name: string;
    abbreviation: string;
    created_at: string;
}

export function mapUnitRow(row: UnitRow): Unit {
    return {
        id: row.id,
        name: row.name,
        abbreviation: row.abbreviation,
        createdAt: row.created_at,
    };
}
