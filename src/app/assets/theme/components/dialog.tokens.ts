import type { DialogDesignTokens } from '@primeuix/themes/types/dialog';

export const dialogTokens = {
    root: {
        borderRadius: '{overlay.modal.border.radius}',
        shadow: '{overlay.modal.shadow}',
    },
    header: { padding: '1.25rem 1.5rem 0.75rem', gap: '0.5rem' },
    title: { fontSize: '1.25rem', fontWeight: '600' },
    content: { padding: '0.75rem 1.5rem 1rem' },
    footer: { padding: '1rem 1.5rem 1.5rem', gap: '0.75rem' },
    colorScheme: {
        light: {
            root: {
                background: '{surface.0}',
                borderColor: '{surface.200}',
                color: '{text.color}',
            },
        },
        dark: {
            root: {
                background: '{surface.900}',
                borderColor: '{surface.700}',
                color: '{text.color}',
            },
        },
    },
} satisfies DialogDesignTokens;
