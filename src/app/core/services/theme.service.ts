import { isPlatformBrowser } from '@angular/common';
import { computed, effect, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { SettingsService } from '@features/settings';
import type { ThemeMode } from '@features/settings/models/settings.model';

function resolveIsDark(mode: ThemeMode, systemDark: boolean): boolean {
    if (mode === 'dark') return true;
    if (mode === 'light') return false;
    return systemDark;
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
    private readonly settingsService = inject(SettingsService);
    private readonly platformId = inject(PLATFORM_ID);
    private readonly storageKey = 'fh-theme';
    private readonly systemDark = signal(false);
    private readonly selectedMode = signal<ThemeMode>(this.readCachedMode());

    readonly mode = computed(() => this.settingsService.settings()?.theme ?? this.selectedMode());
    readonly isDark = computed(() => resolveIsDark(this.mode(), this.systemDark()));

    constructor() {
        if (isPlatformBrowser(this.platformId)) {
            this.systemDark.set(window.matchMedia('(prefers-color-scheme: dark)').matches);
            window
                .matchMedia('(prefers-color-scheme: dark)')
                .addEventListener('change', (event) => this.systemDark.set(event.matches));
        }

        this.apply();

        effect(() => {
            // Depend on both signals so class updates when DB setting, user choice or system preference changes.
            this.isDark();
            this.apply();
        });
    }

    setMode(mode: ThemeMode): void {
        this.selectedMode.set(mode);
        this.cacheMode(mode);
        this.apply();
    }

    private apply(): void {
        if (!isPlatformBrowser(this.platformId)) return;
        document.documentElement.classList.toggle('app-dark', this.isDark());
    }

    private readCachedMode(): ThemeMode {
        if (!isPlatformBrowser(this.platformId)) return 'system';
        const saved = localStorage.getItem(this.storageKey);
        return saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    }

    private cacheMode(mode: ThemeMode): void {
        if (!isPlatformBrowser(this.platformId)) return;
        localStorage.setItem(this.storageKey, mode);
    }
}
