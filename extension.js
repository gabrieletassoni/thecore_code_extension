const vscode = require('vscode');
const { ExecutionContext } = require('./libs/executionContext');

// Every command: its id, its output channel and its module, required on first use.
const COMMANDS = [
    ['thecore.createApp', 'Thecore: Create App', () => require('./commands/createApp')],
    ['thecore.createATOM', 'Thecore: Create ATOM', () => require('./commands/createATOM')],
    ['thecore.addRootAction', 'Thecore: Add Root Action', () => require('./commands/addRootAction')],
    ['thecore.addMemberAction', 'Thecore: Add member action', () => require('./commands/addMemberAction')],
    ['thecore.addCollectionAction', 'Thecore: Add collection action', () => require('./commands/addCollectionAction')],
    ['thecore.addMigration', 'Thecore: Add migration', () => require('./commands/addMigration')],
    ['thecore.addModel', 'Thecore: Add Model', () => require('./commands/addModel')],
    ['thecore.checkPractices', 'Thecore: Check Practices', () => require('./commands/checkPractices')],
];

function activate(context) {
    for (const [id, channel, load] of COMMANDS) {
        // `folder` is the right-clicked folder, undefined from the Command Palette.
        context.subscriptions.push(vscode.commands.registerCommand(id, (folder) =>
            load().perform(new ExecutionContext(channel, folder))
        ));
    }
}

function deactivate() { }

module.exports = {
    activate,
    deactivate
}
