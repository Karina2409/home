import { registerLocaleData } from '@angular/common';
import localeRu from '@angular/common/locales/ru';
import { ApplicationConfig, isDevMode, LOCALE_ID, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { FamilyHearthPreset } from '@assets/family-hearth-preset';
import { RUSSIAN_TRANSLATION } from '@core/i18n/ru-translation';
import { MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';
import { routes } from './app.routes';

// Русская локаль для Angular pipes (`| date`, `| number`) — AGENTS §3.6.
// PrimeNG локализуется отдельно, через `translation` (см. @core/i18n/ru-translation).
registerLocaleData(localeRu);

export const appConfig: ApplicationConfig = {
    providers: [
        provideBrowserGlobalErrorListeners(),
        provideRouter(routes),
        provideServiceWorker('ngsw-worker.js', {
            enabled: !isDevMode(),
            registrationStrategy: 'registerWhenStable:30000',
        }),
        providePrimeNG({
            theme: {
                preset: FamilyHearthPreset,
                options: {
                    darkModeSelector: '.app-dark',
                },
            },
            translation: RUSSIAN_TRANSLATION,
        }),
        { provide: LOCALE_ID, useValue: 'ru-RU' },
        MessageService,
    ],
};
