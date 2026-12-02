import type { CheckboxDesignTokens } from '@primeuix/themes/types/checkbox';

export const checkboxTokens = {
    root: {
        borderRadius: '{border.radius.sm}',
        width: '1.25rem',
        height: '1.25rem',
        shadow: '{form.field.shadow}',
        focusRing: {
            width: '{focus.ring.width}',
            style: '{focus.ring.style}',
            color: '{focus.ring.color}',
            offset: '{focus.ring.offset}',
            shadow: '{focus.ring.shadow}',
        },
        transitionDuration: '{form.field.transition.duration}',
    },
    colorScheme: {
        light: {
            root: {
                background: '{surface.0}',
                checkedBackground: '{primary.500}',
                checkedHoverBackground: '{primary.600}',
                disabledBackground: '{surface.100}',
                filledBackground: '{surface.50}',
                borderColor: '{surface.300}',
                hoverBorderColor: '{primary.400}',
                focusBorderColor: '{primary.500}',
                checkedBorderColor: '{primary.500}',
                checkedHoverBorderColor: '{primary.600}',
                checkedFocusBorderColor: '{primary.500}',
                checkedDisabledBorderColor: '{surface.300}',
                invalidBorderColor: '{red.600}',
            },
            icon: {
                color: '{surface.900}',
                checkedColor: '#ffffff',
                checkedHoverColor: '#ffffff',
                disabledColor: '{surface.500}',
            },
        },
        dark: {
            root: {
                background: '{surface.900}',
                checkedBackground: '{primary.400}',
                checkedHoverBackground: '{primary.300}',
                disabledBackground: '{surface.800}',
                filledBackground: '{surface.800}',
                borderColor: '{surface.600}',
                hoverBorderColor: '{primary.400}',
                focusBorderColor: '{primary.300}',
                checkedBorderColor: '{primary.400}',
                checkedHoverBorderColor: '{primary.300}',
                checkedFocusBorderColor: '{primary.300}',
                checkedDisabledBorderColor: '{surface.600}',
                invalidBorderColor: '{red.400}',
            },
            icon: {
                color: '{surface.0}',
                checkedColor: '{surface.950}',
                checkedHoverColor: '{surface.950}',
                disabledColor: '{surface.400}',
            },
        },
    },
} satisfies CheckboxDesignTokens;
