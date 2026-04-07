const base = require('@fitnessplatform/config/jest/nest');

/** @type {import('jest').Config} */
module.exports = {
  ...base,
  rootDir: '.',
  testRegex: '.*\\.e2e-spec\\.ts$',
  testMatch: undefined,
  roots: ['<rootDir>/test'],
  collectCoverageFrom: undefined,
};
