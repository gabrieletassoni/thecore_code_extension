'use strict';

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

function commandExistence(command) {
    try {
        execSync(`${command} --version`, { encoding: 'utf8', stdio: 'pipe' });
        return true;
    } catch {
        return false;
    }
}

const isPascalCase = (word) => {
    if (typeof word !== 'string') return 'It must be a string.';
    return /^[A-Z][A-Za-z]*$/.test(word);
};

const hasGemspec = (atomDir, atomName) => {
    const atomGemspec = path.join(atomDir, `${atomName}.gemspec`);
    const variantName = atomName.replace(/-/g, '_');
    const atomGemspecVariant = path.join(atomDir, `${variantName}.gemspec`);
    if (fs.existsSync(atomGemspec)) return atomGemspec;
    if (fs.existsSync(atomGemspecVariant)) return atomGemspecVariant;
    return false;
};

const isFile = (filePath) => {
    return fs.existsSync(filePath) && fs.lstatSync(filePath).isFile();
};

// Tolerant of quote style ('/"), version constraint presence/absence, and whether the gem
// line sits inside a `group` block or is bare — a full Ruby/Bundler parse is overkill for
// detecting "is this gem mentioned at all in the Gemfile".
const hasThecoreGenerators = (gemfileContent) => /gem\s+['"]thecore_generators['"]/.test(gemfileContent);

module.exports = {
    commandExistence,
    isPascalCase,
    hasGemspec,
    isFile,
    hasThecoreGenerators,
};
