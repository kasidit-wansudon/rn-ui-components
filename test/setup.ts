import { AccessibilityInfo } from 'react-native';

beforeEach(() => {
  jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(false);
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove() {} } as never);
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});
