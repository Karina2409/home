import { Routes } from '@angular/router';

/**
 * Отдельных роутов `form` больше нет: создание и редактирование продукта —
 * диалоговые окна (`app-fridge-form`) на списке и на карточке продукта.
 * Старые ссылки `/fridge/form` ловит `**` и уводит на список.
 */
export const routes: Routes = [
    {
        path: '',
        loadComponent: () =>
            import('./components/fridge-list/fridge-list.component').then((m) => m.FridgeListComponent),
    },
    {
        path: 'detail/:id',
        loadComponent: () =>
            import('./components/fridge-detail/fridge-detail.component').then((m) => m.FridgeDetailComponent),
    },
    // неизвестный адрес внутри модуля — не роняем приложение, показываем список
    { path: '**', redirectTo: '' },
];
