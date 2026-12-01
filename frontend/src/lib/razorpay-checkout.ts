export interface RazorpayCheckoutOptions {
  keyId?: string;
  orderId: string;
  amountInPaise: number;
  currency?: string;
  name: string;
  description?: string;
  prefill?: {
    name?: string;
    email?: string;
    contact?: string;
  };
  onSuccess: (response: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) => void | Promise<void>;
  onDismiss?: () => void;
  onFailed?: (reason: string) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: any) => void) => void;
    };
  }
}

let scriptPromise: Promise<void> | null = null;

export function loadRazorpayCheckoutScript(): Promise<void> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout requires a browser environment.'));
  }
  if (window.Razorpay) {
    return Promise.resolve();
  }
  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Razorpay Checkout.')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      scriptPromise = null;
      reject(new Error('Failed to load Razorpay Checkout SDK.'));
    };
    document.body.appendChild(script);
  });

  return scriptPromise;
}

export async function openRazorpayStandardCheckout(opts: RazorpayCheckoutOptions): Promise<void> {
  let key = (opts.keyId || '').trim();
  if (!key) {
    const res = await fetch('/api/v1/payments/config');
    if (res.ok) {
      const cfg = await res.json();
      key = (cfg?.keyId || cfg?.data?.keyId || '').trim();
    }
  }
  if (!key) {
    throw new Error('Razorpay Key ID is not configured.');
  }

  await loadRazorpayCheckoutScript();
  if (!window.Razorpay) {
    throw new Error('Razorpay Checkout SDK is unavailable.');
  }

  const rzp = new window.Razorpay({
    key,
    amount: opts.amountInPaise,
    currency: opts.currency || 'INR',
    name: opts.name,
    description: opts.description || 'NFC Smart Card Order',
    order_id: opts.orderId,
    prefill: opts.prefill,
    modal: {
      ondismiss: () => {
        console.log('[RZP_DIAG] modal.ondismiss');
        opts.onDismiss?.();
      },
    },
    handler: (response: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    }) => {
      console.log('[RZP_DIAG] handler success', response?.razorpay_payment_id);
      opts.onSuccess(response);
    },
  });

  rzp.on('payment.failed', (resp: any) => {
    console.log('[RZP_DIAG] payment.failed', resp?.error?.reason || resp?.error?.description);
    const msg =
      resp?.error?.description ||
      resp?.error?.reason ||
      'Payment failed. Please try again.';
    opts.onFailed?.(msg);
  });

  console.log('[RZP_DIAG] Razorpay open', { orderId: opts.orderId, amountInPaise: opts.amountInPaise });
  rzp.open();
}
