import { allowNavigation } from '@/hooks/useRouter';

describe('double-tap navigation guard', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('drops the same move tapped twice, and allows it again later', () => {
    jest.setSystemTime(10_000);
    expect(allowNavigation('push:"/chat/1"')).toBe(true);
    jest.runAllTimers();
    jest.setSystemTime(10_900);
    expect(allowNavigation('push:"/chat/1"')).toBe(false);
    jest.setSystemTime(12_000);
    expect(allowNavigation('push:"/chat/1"')).toBe(true);
    jest.runAllTimers();
  });

  it('drops any second move right after the first', () => {
    jest.setSystemTime(50_000);
    expect(allowNavigation('push:"/a"')).toBe(true);
    jest.runAllTimers();
    jest.setSystemTime(50_300);
    expect(allowNavigation('back:""')).toBe(false);
    jest.setSystemTime(51_000);
    expect(allowNavigation('back:""')).toBe(true);
    jest.runAllTimers();
  });

  it('lets moves made together in one go through', () => {
    jest.setSystemTime(90_000);
    expect(allowNavigation('dismissAll:""')).toBe(true);
    expect(allowNavigation('replace:"/home"')).toBe(true);
    jest.runAllTimers();
  });
});
