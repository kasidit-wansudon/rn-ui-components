module.exports = {
  preset: 'jest-expo',
  resolver: 'react-native-reanimated/jest/resolver.js',
  roots: ['<rootDir>/test'],
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
  // React Native's own mocks live as long as the file and would remember the calls of other tests.
  clearMocks: true,
  testTimeout: 20_000,
};
