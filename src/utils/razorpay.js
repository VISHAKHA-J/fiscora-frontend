const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';
let loading = null;

// Loads Razorpay's checkout script once, the first time it is needed.
function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CHECKOUT_SRC;
      script.async = true;
      script.onload = resolve;
      script.onerror = () => {
        loading = null; // allow a retry later
        script.remove();
        reject(new Error('Could not load Razorpay checkout'));
      };
      document.body.appendChild(script);
    });
  }
  return loading;
}

// Opens the Razorpay payment window for an order made by our backend.
//   onSuccess({ razorpay_payment_id, razorpay_order_id, razorpay_signature })
//   onFailed(message)   a payment attempt failed (the window stays open so the user can retry)
//   onDismiss()         the user closed the window without paying
export async function openCheckout({ order, description, onSuccess, onFailed, onDismiss }) {
  await loadCheckoutScript();

  const checkout = new window.Razorpay({
    key: order.keyId,
    amount: order.amountPaise,
    currency: order.currency,
    order_id: order.razorpayOrderId,
    name: 'Fiscora',
    description,
    theme: { color: '#c9a45c' },
    handler: onSuccess,
    modal: { ondismiss: onDismiss },
  });

  checkout.on('payment.failed', (response) => {
    onFailed(response?.error?.description || 'The payment failed. Please try again.');
  });
  checkout.open();
}