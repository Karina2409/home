import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SettingsService } from '@features/settings';
import type { UserSettings } from '@features/settings/models/settings.model';
import { ThemeService } from './theme.service';

function settingsServiceStub(settings: WritableSignal<UserSettings | null>) {
    return { settings };
}

function setup(settings: UserSettings | null = null) {
    const settingsSignal = signal<UserSettings | null>(settings);
    const matchMediaMock = vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-color-scheme: dark)',
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
    }));
    Object.defineProperty(window, 'matchMedia', { writable: true, value: matchMediaMock });

    TestBed.configureTestingModule({
        providers: [ThemeService, { provide: SettingsService, useValue: settingsServiceStub(settingsSignal) }],
    });

    return { service: TestBed.inject(ThemeService), settingsSignal };
}

describe('ThemeService', () => {
    afterEach(() => {
        document.documentElement.classList.remove('app-dark');
        localStorage.clear();
    });

    it('applies system preference when no cached and no settings value', () => {
        const { service } = setup();
        expect(service.mode()).toBe('system');
    });

    it('applies theme from user settings over cached value', () => {
        localStorage.setItem('fh-theme', 'light');
        const settings: UserSettings = {
            id: '1',
            userId: 'u1',
            theme: 'dark',
            visibleTabs: [],
            pushEnabled: false,
            pushTaskDeadline: false,
            pushTaskAssigned: false,
            pushFridgeExpiry: false,
            updatedAt: new Date().toISOString(),
        };
        const { service, settingsSignal } = setup();
        settingsSignal.set(settings);
        TestBed.flushEffects();
        expect(service.mode()).toBe('dark');
        expect(document.documentElement.classList.contains('app-dark')).toBe(true);
    });

    it('resolves light mode explicitly and removes app-dark', () => {
        const { service } = setup();
        service.setMode('light');
        expect(service.isDark()).toBe(false);
        expect(document.documentElement.classList.contains('app-dark')).toBe(false);
    });

    it('resolves dark mode explicitly and adds app-dark', () => {
        const { service } = setup();
        service.setMode('dark');
        expect(service.isDark()).toBe(true);
        expect(document.documentElement.classList.contains('app-dark')).toBe(true);
    });

    it('caches selected mode in localStorage', () => {
        const { service } = setup();
        service.setMode('dark');
        expect(localStorage.getItem('fh-theme')).toBe('dark');
    });
});
