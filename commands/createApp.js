'use strict';

const { createCommand } = require('../libs/createCommand');

module.exports = { perform: createCommand({ command: 'add-app', what: 'host app', nameHint: 'its folder and its repo' }) };
