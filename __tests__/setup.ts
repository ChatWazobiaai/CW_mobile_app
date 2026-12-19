// Storage the i18n setup reads its saved language from; an in-memory stand-in for tests.
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

// Icons ship as .mjs files Jest won't load; tests only need something to render in their place.
jest.mock('lucide-react-native', () => {
  const { View } = require('react-native');
  const Icon = () => require('react').createElement(View);
  return new Proxy({}, { get: (_target, name) => (name === '__esModule' ? false : Icon) });
});
