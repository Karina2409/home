import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { buttonTokens } from './theme/components/button.tokens';
import { checkboxTokens } from './theme/components/checkbox.tokens';
import { confirmDialogTokens } from './theme/components/confirmdialog.tokens';
import { dialogTokens } from './theme/components/dialog.tokens';
import { inputTextTokens } from './theme/components/inputtext.tokens';
import { primitiveTokens } from './theme/primitive.tokens';
import { semanticTokens } from './theme/semantic.tokens';

export const FamilyHearthPreset = definePreset(Aura, {
    primitive: primitiveTokens,
    semantic: semanticTokens,
    components: {
        button: buttonTokens,
        checkbox: checkboxTokens,
        confirmdialog: confirmDialogTokens,
        dialog: dialogTokens,
        inputtext: inputTextTokens,
    },
});
