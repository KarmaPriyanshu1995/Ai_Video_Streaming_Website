import { apiFetch } from './api';

interface RazorpayResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

type RazorpayCtor = new (options: Record<string, unknown>) => { open: () => void };

function getRazorpay(): RazorpayCtor | undefined {
  return (window as unknown as { Razorpay?: RazorpayCtor }).Razorpay;
}

async function loadRazorpay(): Promise<RazorpayCtor> {
  if (!getRazorpay()) {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('Could not load the payment window. Please try again.'));
      document.body.appendChild(script);
    });
  }
  const ctor = getRazorpay();
  if (!ctor) throw new Error('Could not load the payment window. Please try again.');
  return ctor;
}

// Takes the payment for a prompt pack. Resolves to false when the buyer closes the
// payment window without paying.
export async function buyPromptPack(
  pack: { _id: string; title: string },
  token: string,
  buyer?: { name?: string; email?: string } | null
): Promise<boolean> {
  const { order } = await apiFetch<{
    order: {
      razorpayOrderId: string;
      amountMinor: number;
      currency: string;
      mode: 'live' | 'demo';
      keyId: string;
    };
  }>('/api/payments/razorpay/create-order', {
    method: 'POST',
    token,
    body: JSON.stringify({ purpose: 'prompt_pack', promptPackId: pack._id }),
  });

  const verify = (response: Partial<RazorpayResponse>) =>
    apiFetch('/api/payments/razorpay/verify', {
      method: 'POST',
      token,
      body: JSON.stringify(response),
    });

  // Local development without Razorpay keys.
  if (order.mode !== 'live') {
    await verify({ razorpay_order_id: order.razorpayOrderId });
    return true;
  }

  const Razorpay = await loadRazorpay();
  return new Promise<boolean>((resolve, reject) => {
    new Razorpay({
      key: order.keyId,
      amount: order.amountMinor,
      currency: order.currency,
      name: 'StoryLoom',
      description: pack.title,
      order_id: order.razorpayOrderId,
      prefill: { name: buyer?.name || '', email: buyer?.email || '' },
      theme: { color: '#C84B31' },
      handler: (response: RazorpayResponse) => {
        verify(response).then(
          () => resolve(true),
          () =>
            reject(
              new Error(
                'Your payment went through but is still being confirmed. Refresh in a minute, and do not pay again.'
              )
            )
        );
      },
      modal: { ondismiss: () => resolve(false) },
    }).open();
  });
}
