import { Routes } from '@angular/router';

export const routes: Routes = [
    {
        path: '',
        loadComponent: () => import('./supplies-page.component').then((m) => m.SuppliesPageComponent),
    },
    {
        path: 'detail/:id',
        loadComponent: () =>
            import('./components/supply-detail/supply-detail.component').then((m) => m.SupplyDetailComponent),
    },
    // неизвестный адрес внутри модуля — не роняем приложение, показываем список
    { path: '**', redirectTo: '' },
];
