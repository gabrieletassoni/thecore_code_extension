'use strict';

const vscode = require('vscode');

// The prompts of a command. Every method returns null when the user dismisses it.
class CommandRunner {
    async input({ prompt, placeHolder, validate, optional = false }) {
        const value = await vscode.window.showInputBox({
            ignoreFocusOut: true,
            prompt,
            placeHolder,
            validateInput: validate,
        });
        if (value === undefined) return null;
        if (!optional && value === '') return null;
        return value;
    }

    // One of `items` ({ label, description?, value }): its value.
    async pick({ items, placeHolder }) {
        const picked = await vscode.window.showQuickPick(items, { ignoreFocusOut: true, placeHolder });
        return picked === undefined ? null : picked.value;
    }
}

module.exports = { CommandRunner };
