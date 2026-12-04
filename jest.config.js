/** Unit tests of the JS layer; the native module is mocked (see src/__tests__). */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  modulePathIgnorePatterns: ['<rootDir>/example/', '<rootDir>/lib/'],
};
