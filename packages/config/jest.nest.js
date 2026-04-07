const base = require('./jest.base');

/** @type {import('jest').Config} */
const config = {
  ...base,
  moduleFileExtensions: ['js', 'json', 'ts'],
  testRegex: '.*\\.spec\\.ts$',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testMatch: undefined,
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/*.spec.ts',
    '!src/main.ts',
    '!src/database/migrations/**',
    '!src/database/seeds/**',
  ],
};

module.exports = config;
