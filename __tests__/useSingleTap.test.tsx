import { act, renderHook } from '@testing-library/react-native';

import { useSingleTap } from '@/hooks/useSingleTap';

describe('useSingleTap', () => {
  beforeEach(() => jest.useFakeTimers({ now: 1_000_000 }));
  afterEach(() => jest.useRealTimers());

  it('runs a quick double tap once', async () => {
    const handler = jest.fn();
    const { result } = await renderHook(() => useSingleTap(handler));
    await act(async () => {
      result.current();
      result.current();
    });
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('runs again once the gap has passed, with the arguments given', async () => {
    const handler = jest.fn();
    const { result } = await renderHook(() => useSingleTap(handler));
    await act(async () => result.current('first'));
    jest.setSystemTime(1_000_000 + 700);
    await act(async () => result.current('second'));
    expect(handler.mock.calls).toEqual([['first'], ['second']]);
  });
});
