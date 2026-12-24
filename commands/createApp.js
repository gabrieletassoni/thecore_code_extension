'use strict';

const { createCommand } = require('../libs/createCommand');

module.exports = { perform: createCommand({ command: 'add-app', what: 'app' }) };
