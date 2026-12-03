import { cancelHelp } from '@/src/features/subscriptions/cancelHelp';

const links = { netflix: 'https://www.netflix.com/cancelplan' };

describe('cancelHelp', () => {
  it('offers the verified direct link for a known service', () => {
    const help = cancelHelp('Netflix', { platform: 'ios', links });
    expect(help.direct).toEqual({
      label: 'Cancel on Netflix',
      url: 'https://www.netflix.com/cancelplan',
    });
    expect(help.website).toBeNull();
  });

  it('falls back to the service website when there is no direct link', () => {
    const help = cancelHelp('Hulu', { platform: 'ios', links: {} });
    expect(help.direct).toBeNull();
    expect(help.website).toBe('https://hulu.com');
  });

  it('uses a custom service website when given', () => {
    const help = cancelHelp('My Gym', {
      platform: 'android',
      links: {},
      customWebsite: 'https://gym.example',
    });
    expect(help.website).toBe('https://gym.example');
  });

  it('always lists the app stores, with the current platform first', () => {
    expect(cancelHelp('Netflix', { platform: 'ios', links }).stores.map((s) => s.label)).toEqual([
      'Billed through the App Store',
      'Billed through Google Play',
    ]);
    expect(
      cancelHelp('Netflix', { platform: 'android', links }).stores.map((s) => s.label)
    ).toEqual(['Billed through Google Play', 'Billed through the App Store']);
  });

  it('has neither a direct link nor a website for an unknown service', () => {
    const help = cancelHelp('Something Local', { platform: 'ios', links: {} });
    expect(help.direct).toBeNull();
    expect(help.website).toBeNull();
    expect(help.stores).toHaveLength(2);
  });
});

describe('CANCEL_LINKS table', () => {
  const { CANCEL_LINKS } = jest.requireActual('@/src/constants/cancelLinks');
  const { SERVICES } = jest.requireActual('@/src/constants/services');
  const ids = new Set(SERVICES.map((s: { id: string }) => s.id));

  it('only uses real service ids and https links', () => {
    for (const [id, url] of Object.entries(CANCEL_LINKS as Record<string, string>)) {
      expect({ id, known: ids.has(id) }).toEqual({ id, known: true });
      expect(url.startsWith('https://')).toBe(true);
    }
  });

  it('gives known services their direct link by name', () => {
    expect(cancelHelp('Netflix', { platform: 'ios' }).direct?.url).toBe(
      'https://www.netflix.com/cancelplan'
    );
    expect(cancelHelp('Apple Music', { platform: 'ios' }).direct?.url).toBe(
      'https://apps.apple.com/account/subscriptions'
    );
  });
});
