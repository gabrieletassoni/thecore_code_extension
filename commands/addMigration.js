'use strict';

const { recordCommand } = require('../libs/generatorCommand');

module.exports = { perform: recordCommand('migration') };
