import type { ConfirmDialogDesignTokens } from '@primeuix/themes/types/confirmdialog';

export const confirmDialogTokens = {
    content: { gap: '1rem' },
    colorScheme: {
        light: { icon: { size: '2rem', color: '{primary.500}' } },
        dark: { icon: { size: '2rem', color: '{primary.300}' } },
    },
} satisfies ConfirmDialogDesignTokens;
