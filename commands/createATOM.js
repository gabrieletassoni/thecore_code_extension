'use strict';

const { createCommand } = require('../libs/createCommand');

module.exports = { perform: createCommand({ command: 'add-atom', what: 'ATOM', nameHint: 'its folder, its repo and its gem' }) };
