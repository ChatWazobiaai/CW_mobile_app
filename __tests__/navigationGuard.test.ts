import { allowNavigation, isCurrentScreen, markNavigationSettled } from '@/hooks/useRouter';

describe('double-tap navigation guard', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('drops the same move tapped twice, and allows it again later', () => {
    jest.setSystemTime(10_000);
    expect(allowNavigation('push:"/chat/1"')).toBe(true);
    jest.runAllTimers();
    markNavigationSettled();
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

  it('keeps the same move blocked until its screen has opened', () => {
    jest.setSystemTime(130_000);
    expect(allowNavigation('push:"/chat/2"')).toBe(true);
    jest.runAllTimers();
    // A slow screen: 2 s later it still hasn't opened, so a second tap is still a double tap.
    jest.setSystemTime(132_000);
    expect(allowNavigation('push:"/chat/2"')).toBe(false);
    markNavigationSettled();
    jest.setSystemTime(134_000);
    expect(allowNavigation('push:"/chat/2"')).toBe(true);
    jest.runAllTimers();
  });

  it('frees a move whose screen never opened after a while', () => {
    jest.setSystemTime(170_000);
    expect(allowNavigation('push:"/x"')).toBe(true);
    jest.runAllTimers();
    jest.setSystemTime(173_500);
    expect(allowNavigation('push:"/x"')).toBe(true);
    jest.runAllTimers();
  });

  it('knows a push to the screen already showing', () => {
    expect(isCurrentScreen('/(tabs)/settings', '/settings')).toBe(true);
    expect(isCurrentScreen('/settings/', '/settings')).toBe(true);
    expect(isCurrentScreen('/settings/profile', '/settings')).toBe(false);
    expect(isCurrentScreen('/(tabs)', '/')).toBe(true);
    expect(isCurrentScreen({ pathname: '/chat/[id]', params: { id: '1' } }, '/chat/1')).toBe(false);
  });
});
