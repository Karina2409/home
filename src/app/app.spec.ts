import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ThemeService } from '@services/theme.service';
import { MessageService } from 'primeng/api';
import { App } from './app';

describe('App', () => {
    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [App],
            providers: [
                MessageService,
                provideRouter([]),
                {
                    provide: ThemeService,
                    useValue: { setMode: vi.fn(), mode: signal('system'), isDark: signal(false) },
                },
            ],
        }).compileComponents();
    });

    it('should create the app', () => {
        const fixture = TestBed.createComponent(App);
        const app = fixture.componentInstance;
        expect(app).toBeTruthy();
    });

    it('should render the application shell', async () => {
        const fixture = TestBed.createComponent(App);
        await fixture.whenStable();
        const compiled = fixture.nativeElement as HTMLElement;
        // либо спиннер первичной загрузки сессии, либо основной каркас со <main>
        const hasShell =
            compiled.querySelector('p-progressspinner') !== null || compiled.querySelector('main') !== null;
        expect(hasShell).toBe(true);
    });
});
