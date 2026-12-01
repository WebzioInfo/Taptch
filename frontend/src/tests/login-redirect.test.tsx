import { describe, it, expect, beforeEach } from 'vitest';
import { resolvePostAuthRedirect, performCompleteLogout } from '../lib/auth/client';
import {
  savePendingPurchaseIntent,
  getPendingPurchaseIntent,
  clearPendingPurchaseIntent,
} from '../hooks/usePurchaseJourney';

describe('Post-Authentication Redirect Resolution', () => {
  beforeEach(() => {
    clearPendingPurchaseIntent();
  });

  it('routes direct customer login (personal or business) to /dashboard', () => {
    expect(resolvePostAuthRedirect({ redirectParam: null, systemRole: 'user' })).toBe('/dashboard');
    expect(resolvePostAuthRedirect({ redirectParam: '', systemRole: 'user' })).toBe('/dashboard');
    expect(resolvePostAuthRedirect({ redirectParam: null, systemRole: null })).toBe('/dashboard');
  });

  it('routes direct admin login to /admin and support_admin to /admin/tickets', () => {
    expect(resolvePostAuthRedirect({ redirectParam: null, systemRole: 'admin' })).toBe('/admin');
    expect(resolvePostAuthRedirect({ redirectParam: null, systemRole: 'super_admin' })).toBe('/admin');
    expect(resolvePostAuthRedirect({ redirectParam: null, systemRole: 'support_admin' })).toBe('/admin/tickets');
  });

  it('preserves explicit protected-route ?redirect= targets such as /checkout or /orders', () => {
    expect(
      resolvePostAuthRedirect({
        redirectParam: '/checkout?productId=prod_matte_obsidian&variantId=var_matte_black',
        systemRole: 'user',
      }),
    ).toBe('/checkout?productId=prod_matte_obsidian&variantId=var_matte_black');

    expect(
      resolvePostAuthRedirect({
        redirectParam: '/orders',
        systemRole: 'user',
      }),
    ).toBe('/orders');
  });

  it('preserves location.state.from when ?redirect= is absent', () => {
    expect(
      resolvePostAuthRedirect({
        redirectParam: null,
        fromState: { pathname: '/cards', search: '?tab=active' },
        systemRole: 'user',
      }),
    ).toBe('/cards?tab=active');
  });

  it('blocks open redirects and auth redirect loops (/login, /register)', () => {
    expect(
      resolvePostAuthRedirect({ redirectParam: 'https://evil.com/phish', systemRole: 'user' }),
    ).toBe('/dashboard');
    expect(
      resolvePostAuthRedirect({ redirectParam: '//evil.com/phish', systemRole: 'user' }),
    ).toBe('/dashboard');
    expect(
      resolvePostAuthRedirect({ redirectParam: '/login', systemRole: 'user' }),
    ).toBe('/dashboard');
    expect(
      resolvePostAuthRedirect({ redirectParam: '/register?foo=1', systemRole: 'user' }),
    ).toBe('/dashboard');
  });

  it('does not allow stale pending purchase intent in localStorage to hijack direct login to /checkout', () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as any).window;
    const prevLocalStorage = (globalThis as any).localStorage;
    const prevSessionStorage = (globalThis as any).sessionStorage;

    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    };
    (globalThis as any).window = globalThis;
    (globalThis as any).localStorage = mockStorage;
    (globalThis as any).sessionStorage = mockStorage;

    try {
      savePendingPurchaseIntent({ selectedProductId: 'prod_metal_black', quantity: 1 });
      expect(getPendingPurchaseIntent()?.selectedProductId).toBe('prod_metal_black');

      // Direct login without ?redirect= must still land on /dashboard
      expect(resolvePostAuthRedirect({ redirectParam: null, systemRole: 'user' })).toBe('/dashboard');
    } finally {
      (globalThis as any).window = prevWindow;
      (globalThis as any).localStorage = prevLocalStorage;
      (globalThis as any).sessionStorage = prevSessionStorage;
    }
  });

  it('clears stale pending purchase intent on complete logout', async () => {
    const store = new Map<string, string>();
    const prevWindow = (globalThis as any).window;
    const prevLocalStorage = (globalThis as any).localStorage;
    const prevSessionStorage = (globalThis as any).sessionStorage;

    const mockStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
      clear: () => store.clear(),
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    };
    (globalThis as any).window = globalThis;
    (globalThis as any).localStorage = mockStorage;
    (globalThis as any).sessionStorage = mockStorage;

    try {
      savePendingPurchaseIntent({ selectedProductId: 'prod_metal_gold', quantity: 2 });
      expect(getPendingPurchaseIntent()).not.toBeNull();

      await performCompleteLogout();
      expect(getPendingPurchaseIntent()).toBeNull();
    } finally {
      (globalThis as any).window = prevWindow;
      (globalThis as any).localStorage = prevLocalStorage;
      (globalThis as any).sessionStorage = prevSessionStorage;
    }
  });
});
