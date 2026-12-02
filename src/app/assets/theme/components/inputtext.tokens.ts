import type { InputTextDesignTokens } from '@primeuix/themes/types/inputtext';

export const inputTextTokens = {
    colorScheme: {
        light: {
            root: {
                background: '{surface.0}',
                disabledBackground: '{surface.100}',
                filledBackground: '{surface.50}',
                filledHoverBackground: '{surface.100}',
                filledFocusBackground: '{surface.0}',
                borderColor: '{surface.300}',
                hoverBorderColor: '{primary.400}',
                focusBorderColor: '{primary.500}',
                invalidBorderColor: '{red.600}',
                color: '{surface.900}',
                disabledColor: '{surface.500}',
                placeholderColor: '{surface.500}',
                invalidPlaceholderColor: '{red.600}',
            },
        },
        dark: {
            root: {
                background: '{surface.900}',
                disabledBackground: '{surface.800}',
                filledBackground: '{surface.800}',
                filledHoverBackground: '{surface.700}',
                filledFocusBackground: '{surface.800}',
                borderColor: '{surface.600}',
                hoverBorderColor: '{primary.400}',
                focusBorderColor: '{primary.300}',
                invalidBorderColor: '{red.400}',
                color: '{surface.0}',
                disabledColor: '{surface.400}',
                placeholderColor: '{surface.400}',
                invalidPlaceholderColor: '{red.300}',
            },
        },
    },
} satisfies InputTextDesignTokens;
