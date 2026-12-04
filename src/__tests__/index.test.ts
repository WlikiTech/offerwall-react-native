/* The JS layer with the native module mocked: argument checks, error mapping, events → listener callbacks. */

type Handler = (event: unknown) => void;

const listeners = new Map<string, Set<Handler>>();

function emit(event: unknown): void {
  for (const h of Array.from(listeners.get('RewardrailOfferwallEvent') ?? [])) h(event);
}

function listenerCount(): number {
  return listeners.get('RewardrailOfferwallEvent')?.size ?? 0;
}

const native = {
  initialize: jest.fn(async () => undefined),
  isInitialized: jest.fn(async () => true),
  setUser: jest.fn(async () => undefined),
  showOfferwall: jest.fn(),
  setAdvertisingIdConsent: jest.fn(),
  setAdvertisingId: jest.fn(async () => undefined),
  addListener: jest.fn(),
  removeListeners: jest.fn(),
  getConstants: jest.fn(() => ({ sdkVersion: '0.1.0' })),
};

const mockRN = {
  NativeModules: { RNRewardrailOfferwall: native as unknown },
  Platform: { OS: 'android' as 'android' | 'ios' },
  processColor: (c: unknown) => (typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? (0xff000000 | parseInt(c.slice(1), 16)) >>> 0 : null),
  NativeEventEmitter: class {
    constructor(public readonly module: unknown) {}
    addListener(name: string, handler: Handler) {
      const set = listeners.get(name) ?? new Set<Handler>();
      set.add(handler);
      listeners.set(name, set);
      return { remove: () => set.delete(handler) };
    }
  },
};

jest.mock('react-native', () => mockRN);

import { Rewardrail, RewardrailError } from '../index';
import { normalizeCode } from '../errors';

const SIG = 'a'.repeat(64);

beforeEach(() => {
  jest.clearAllMocks();
  listeners.clear();
  mockRN.Platform.OS = 'android';
  mockRN.NativeModules.RNRewardrailOfferwall = native;
});

describe('init', () => {
  it('passes the trimmed key and converted options to native', async () => {
    await Rewardrail.init('  pk_test  ', {
      fullscreen: true,
      loaderBackgroundColor: '#101828',
      loaderLogo: 'logo',
      advertisingIdConsent: true,
      endpoint: 'http://10.0.2.2:8200',
    });
    expect(native.initialize).toHaveBeenCalledWith('pk_test', {
      fullscreen: true,
      loaderBackgroundColor: 0xff101828,
      loaderLogo: 'logo',
      advertisingIdConsent: true,
      endpoint: 'http://10.0.2.2:8200',
    });
  });

  it('sends no option the app did not set', async () => {
    await Rewardrail.init('pk_test');
    expect(native.initialize).toHaveBeenCalledWith('pk_test', {});
  });

  it('rejects an empty key without calling native', async () => {
    await expect(Rewardrail.init('  ')).rejects.toMatchObject({ code: 'INVALID_CONFIG' });
    expect(native.initialize).not.toHaveBeenCalled();
  });

  it('rejects a colour React Native cannot read', async () => {
    await expect(Rewardrail.init('pk', { loaderBackgroundColor: 'not-a-colour' })).rejects.toMatchObject({
      code: 'INVALID_CONFIG',
    });
  });

  it('maps a native rejection (iOS camelCase code) to a RewardrailError', async () => {
    native.initialize.mockRejectedValueOnce(Object.assign(new Error('The endpoint must use https.'), { code: 'invalidConfig' }));
    const error = await Rewardrail.init('pk', { endpoint: 'http://example.com' }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(RewardrailError);
    expect(error).toMatchObject({ code: 'INVALID_CONFIG', message: 'The endpoint must use https.' });
  });

  it('rejects with NOT_LINKED when the native module is missing', async () => {
    mockRN.NativeModules.RNRewardrailOfferwall = undefined;
    await expect(Rewardrail.init('pk')).rejects.toMatchObject({ code: 'NOT_LINKED' });
    await expect(Rewardrail.isInitialized()).resolves.toBe(false);
    expect(Rewardrail.nativeSdkVersion()).toBeNull();
  });
});

describe('setUser', () => {
  it('passes the link to native', async () => {
    await Rewardrail.setUser({ userId: 'u1', timestamp: 1733300000, signature: SIG });
    expect(native.setUser).toHaveBeenCalledWith('u1', 1733300000, SIG);
  });

  it('accepts a timestamp sent as a string of digits', async () => {
    await Rewardrail.setUser({ userId: 'u1', timestamp: '1733300000', signature: SIG });
    expect(native.setUser).toHaveBeenCalledWith('u1', 1733300000, SIG);
  });

  it.each([1.5, -1, 0, Number.NaN, 'soon', '17333e5'])('rejects timestamp %p', async (timestamp) => {
    await expect(Rewardrail.setUser({ userId: 'u1', timestamp: timestamp as never, signature: SIG })).rejects.toMatchObject({
      code: 'INVALID_USER_LINK',
    });
    expect(native.setUser).not.toHaveBeenCalled();
  });

  it('rejects a missing link', async () => {
    await expect(Rewardrail.setUser(undefined as never)).rejects.toMatchObject({ code: 'INVALID_USER_LINK' });
  });

  it('maps the native validation error', async () => {
    native.setUser.mockRejectedValueOnce({ code: 'INVALID_USER_LINK', message: 'signature must be 64 hex characters (HMAC-SHA256).' });
    await expect(Rewardrail.setUser({ userId: 'u1', timestamp: 1, signature: 'x' })).rejects.toMatchObject({
      code: 'INVALID_USER_LINK',
      message: 'signature must be 64 hex characters (HMAC-SHA256).',
    });
  });
});

describe('showOfferwall', () => {
  it('turns native events into listener calls and stops listening when closed', () => {
    const l = { onShowed: jest.fn(), onOfferStarted: jest.fn(), onClosed: jest.fn(), onFailed: jest.fn() };
    Rewardrail.showOfferwall(l);
    expect(native.showOfferwall).toHaveBeenCalledTimes(1);
    expect(listenerCount()).toBe(1);

    emit({ type: 'showed' });
    emit({ type: 'offerStarted', offerId: 'off_42' });
    emit({ type: 'offerStarted', offerId: '' });
    emit({ type: 'closed' });
    emit({ type: 'showed' });

    expect(l.onShowed).toHaveBeenCalledTimes(1);
    expect(l.onOfferStarted).toHaveBeenCalledTimes(1);
    expect(l.onOfferStarted).toHaveBeenCalledWith('off_42');
    expect(l.onClosed).toHaveBeenCalledTimes(1);
    expect(l.onFailed).not.toHaveBeenCalled();
    expect(listenerCount()).toBe(0);
  });

  it('gives onFailed a RewardrailError with a normalised code', () => {
    const onFailed = jest.fn();
    Rewardrail.showOfferwall({ onFailed });
    emit({ type: 'failed', code: 'badSignature', message: 'The user link is not signed with this app’s secret.' });
    expect(onFailed).toHaveBeenCalledTimes(1);
    const error = onFailed.mock.calls[0][0];
    expect(error).toBeInstanceOf(RewardrailError);
    expect(error).toMatchObject({ code: 'BAD_SIGNATURE', message: 'The user link is not signed with this app’s secret.' });
    expect(listenerCount()).toBe(0);
  });

  it('only the latest listener receives events', () => {
    const first = { onShowed: jest.fn() };
    const second = { onShowed: jest.fn() };
    Rewardrail.showOfferwall(first);
    Rewardrail.showOfferwall(second);
    emit({ type: 'showed' });
    expect(first.onShowed).not.toHaveBeenCalled();
    expect(second.onShowed).toHaveBeenCalledTimes(1);
    expect(listenerCount()).toBe(1);
  });

  it('works without a listener', () => {
    expect(() => {
      Rewardrail.showOfferwall();
      emit({ type: 'showed' });
      emit({ type: 'closed' });
    }).not.toThrow();
  });

  it('reports NOT_LINKED through onFailed, asynchronously, when the native module is missing', async () => {
    mockRN.NativeModules.RNRewardrailOfferwall = undefined;
    const onFailed = jest.fn();
    Rewardrail.showOfferwall({ onFailed });
    expect(onFailed).not.toHaveBeenCalled();
    await new Promise<void>((r) => setTimeout(() => r(), 5));
    expect(onFailed).toHaveBeenCalledWith(expect.objectContaining({ code: 'NOT_LINKED' }));
  });
});

describe('advertising id', () => {
  it('Android: consent goes to native; setAdvertisingId does nothing', async () => {
    Rewardrail.setAdvertisingIdConsent(true);
    await Rewardrail.setAdvertisingId('6D92078A-8246-4BA4-AE5B-76104861E7DC');
    expect(native.setAdvertisingIdConsent).toHaveBeenCalledWith(true);
    expect(native.setAdvertisingId).not.toHaveBeenCalled();
  });

  it('iOS: the IDFA goes to native; consent does nothing', async () => {
    mockRN.Platform.OS = 'ios';
    Rewardrail.setAdvertisingIdConsent(true);
    await Rewardrail.setAdvertisingId('6D92078A-8246-4BA4-AE5B-76104861E7DC');
    await Rewardrail.setAdvertisingId(null);
    expect(native.setAdvertisingIdConsent).not.toHaveBeenCalled();
    expect(native.setAdvertisingId).toHaveBeenNthCalledWith(1, '6D92078A-8246-4BA4-AE5B-76104861E7DC');
    expect(native.setAdvertisingId).toHaveBeenNthCalledWith(2, null);
  });

  it('iOS: a value that is not a UUID is rejected by native as INVALID_ARGUMENT', async () => {
    mockRN.Platform.OS = 'ios';
    native.setAdvertisingId.mockRejectedValueOnce({ code: 'INVALID_ARGUMENT', message: 'The IDFA must be a UUID.' });
    await expect(Rewardrail.setAdvertisingId('nope')).rejects.toMatchObject({ code: 'INVALID_ARGUMENT' });
  });
});

describe('misc', () => {
  it('reads the native SDK version from the constants', () => {
    expect(Rewardrail.nativeSdkVersion()).toBe('0.1.0');
  });

  it('isInitialized asks native', async () => {
    await expect(Rewardrail.isInitialized()).resolves.toBe(true);
  });

  it.each([
    ['notInitialized', 'NOT_INITIALIZED'],
    ['NOT_LIVE', 'NOT_LIVE'],
    ['network', 'NETWORK'],
    ['rateLimited', 'RATE_LIMITED'],
    ['invalidUserLink', 'INVALID_USER_LINK'],
    ['WEBVIEW_UNAVAILABLE', 'WEBVIEW_UNAVAILABLE'],
    ['EUNSPECIFIED', 'UNKNOWN'],
    [undefined, 'UNKNOWN'],
  ])('normalizeCode(%p) = %p', (input, expected) => {
    expect(normalizeCode(input)).toBe(expected);
  });
});
