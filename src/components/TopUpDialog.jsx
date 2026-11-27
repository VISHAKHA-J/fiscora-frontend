import { useEffect, useRef, useState } from 'react';
import SelectField from './SelectField.jsx';
import { createOrder, verifyPayment } from '../services/paymentService.js';
import { parseApiError } from '../services/apiError.js';
import { openCheckout } from '../utils/razorpay.js';
import { formatMoney } from '../utils/money.js';

const QUICK_AMOUNTS = [500, 1000, 5000];

// Tops up an account through Razorpay Checkout.
//   accounts          the user's accounts
//   initialAccountId  optional: preselect an account
//   onPaid()          called once a payment is verified and credited (refresh the screen behind)
//   onClose()         close the dialog
export default function TopUpDialog({ accounts, initialAccountId, onPaid, onClose }) {
  const [accountId, setAccountId] = useState(
    initialAccountId ? String(initialAccountId) : accounts.length === 1 ? String(accounts[0].id) : '',
  );
  const [amount, setAmount] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [phase, setPhase] = useState('form'); // form | working | confirming | done
  const [paid, setPaid] = useState(null);
  const phaseRef = useRef(phase);
  const amountRef = useRef(null);
  phaseRef.current = phase;

  const busy = phase === 'working' || phase === 'confirming';

  useEffect(() => {
    amountRef.current?.focus();
    const onKey = (event) => {
      // Escape also belongs to the Razorpay window, and must never cancel a payment being confirmed.
      if (event.key === 'Escape' && (phaseRef.current === 'form' || phaseRef.current === 'done')) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handlePay = async (event) => {
    event.preventDefault();
    const next = {};
    const text = amount.trim();
    if (!accountId) next.accountId = 'Choose an account.';
    if (!text) next.amount = 'Enter an amount.';
    else if (!/^\d+(\.\d{1,2})?$/.test(text)) next.amount = 'Use numbers only, with up to two decimals.';
    else if (Number(text) < 1) next.amount = 'The minimum top-up is ₹1.';
    else if (Number(text) > 100000) next.amount = 'The maximum top-up is ₹1,00,000.';

    setErrors(next);
    setFormError('');
    if (Object.keys(next).length) return;

    setPhase('working');

    let order;
    try {
      order = await createOrder({ accountId: Number(accountId), amount: Number(text) });
    } catch (error) {
      const parsed = parseApiError(error);
      if (Object.keys(parsed.fieldErrors).length) setErrors(parsed.fieldErrors);
      else setFormError(parsed.message);
      setPhase('form');
      return;
    }

    try {
      await openCheckout({
        order,
        description: `Top up ${order.accountName}`,
        onSuccess: async (response) => {
          setFormError('');
          setPhase('confirming');
          try {
            const payment = await verifyPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setPaid(payment);
            setPhase('done');
            onPaid();
          } catch {
            setFormError(
              "We couldn't confirm your payment. If you were charged, check Payments before trying again.",
            );
            setPhase('form');
          }
        },
        onFailed: (message) => setFormError(message),
        // Closing the window without paying returns to the form. After a success this is ignored.
        onDismiss: () => setPhase((current) => (current === 'working' ? 'form' : current)),
      });
    } catch {
      setFormError("We couldn't open the payment window. Check your connection and try again.");
      setPhase('form');
    }
  };

  return (
    <div
      className="fixed inset-0 z-10 flex items-center justify-center bg-[rgba(4,10,11,0.76)] p-6"
      onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="topup-title"
        className="max-h-full w-full max-w-110 overflow-y-auto rounded border border-[#243c3f] bg-pane p-9"
      >
        {phase === 'done' ? (
          <>
            <h2 id="topup-title" className="font-display text-[32px] leading-[1.15]">
              Top-up complete.
            </h2>
            <p role="status" className="mt-3 text-base leading-[1.6] text-mist">
              <span className="font-medium text-bone">{formatMoney(paid.amount)}</span> was added to{' '}
              <span className="font-medium text-bone">{paid.accountName}</span>. It also shows up in your
              transactions as income.
            </p>
            <button
              type="button"
              onClick={onClose}
              autoFocus
              className="mt-8 h-13 w-full cursor-pointer rounded-[7px] bg-brass text-base font-semibold text-ink hover:bg-brass-light focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-bone"
            >
              Done
            </button>
          </>
        ) : (
          <form onSubmit={handlePay} noValidate>
            <h2 id="topup-title" className="font-display text-[32px] leading-[1.15]">
              Top up an account
            </h2>
            <p className="mt-1.5 text-[15px] leading-normal text-mist">
              Test mode: Razorpay's practice checkout, so no real money moves.
            </p>

            <SelectField
              id="topup-account"
              label="Account"
              value={accountId}
              onChange={(event) => {
                setAccountId(event.target.value);
                setErrors((current) => ({ ...current, accountId: undefined }));
              }}
              options={accounts.map((item) => ({ value: String(item.id), label: item.name }))}
              placeholder="Choose an account"
              error={errors.accountId}
            />

            <div className="mt-6">
              <label htmlFor="topup-amount" className="block text-sm font-medium text-mist">
                Amount
              </label>
              <div
                className={`mt-1 flex items-baseline gap-2 border-b ${
                  errors.amount ? 'border-error' : 'border-rule'
                } focus-within:border-brass`}
              >
                <span className="text-lg font-medium text-mist">₹</span>
                <input
                  id="topup-amount"
                  ref={amountRef}
                  inputMode="decimal"
                  value={amount}
                  disabled={busy}
                  onChange={(event) => {
                    setAmount(event.target.value);
                    setErrors((current) => ({ ...current, amount: undefined }));
                  }}
                  aria-invalid={errors.amount ? 'true' : undefined}
                  aria-describedby={errors.amount ? 'topup-amount-error' : undefined}
                  className="block min-w-0 flex-1 rounded-none bg-transparent py-3 text-lg font-medium tabular-nums text-bone caret-brass outline-none"
                />
              </div>
              {errors.amount && (
                <p id="topup-amount-error" className="mt-2 text-sm text-error">
                  {errors.amount}
                </p>
              )}
              <div className="mt-2 flex gap-1">
                {QUICK_AMOUNTS.map((value) => (
                  <button
                    key={value}
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setAmount(String(value));
                      setErrors((current) => ({ ...current, amount: undefined }));
                    }}
                    className="min-h-10 cursor-pointer px-2 text-sm font-medium text-mist hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass"
                  >
                    {formatMoney(value).replace('.00', '')}
                  </button>
                ))}
              </div>
            </div>

            {formError && (
              <p role="alert" className="mt-6 text-sm text-error">
                {formError}
              </p>
            )}

            <div className="mt-8 flex items-center gap-4">
              <button
                type="submit"
                disabled={busy}
                className="h-13 flex-1 cursor-pointer rounded-[7px] bg-brass text-base font-semibold text-ink hover:bg-brass-light focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-bone disabled:cursor-wait disabled:opacity-70"
              >
                {phase === 'confirming'
                  ? 'Confirming payment…'
                  : phase === 'working'
                    ? 'Opening Razorpay…'
                    : 'Pay with Razorpay'}
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className="min-h-11 cursor-pointer px-2 text-[15px] font-medium text-mist hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}