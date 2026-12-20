import { inAppRouteFor } from '@/utils/appLinks';

describe('inAppRouteFor', () => {
  it('opens our own invite and chat links as app screens', () => {
    expect(inAppRouteFor('https://www.chatwazobiaai.com/open/join/b9ln4MeGG6aZ')).toBe('/join/b9ln4MeGG6aZ');
    expect(inAppRouteFor('https://chatwazobiaai.com/open/invite/call/abc123')).toBe('/invite/call/abc123');
    expect(inAppRouteFor('https://www.chatwazobiaai.com/chat/42')).toBe('/chat/42');
    expect(inAppRouteFor('chatwazobia://join/xyz')).toBe('/join/xyz');
  });

  it('leaves website pages and other sites to the browser', () => {
    expect(inAppRouteFor('https://www.chatwazobiaai.com/privacy')).toBeNull();
    expect(inAppRouteFor('https://www.chatwazobiaai.com.evil.com/open/join/x')).toBeNull();
    expect(inAppRouteFor('https://example.com/open/join/x')).toBeNull();
  });
});
