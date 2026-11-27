import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import TopUpDialog from '../components/TopUpDialog.jsx';
import { getAccounts } from '../services/accountService.js';
import { parseApiError } from '../services/apiError.js';
import { getPayments } from '../services/paymentService.js';
import { formatDate } from '../utils/date.js';
import { formatMoney } from '../utils/money.js';

const addButton =
  'cursor-pointer rounded-[7px] bg-brass px-6 font-semibold text-ink hover:bg-brass-light focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-bone';
const textAction =
  'min-h-10 cursor-pointer px-1.5 text-sm font-medium text-mist hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass';
const inlineLink =
  'text-brass underline underline-offset-4 hover:text-bone focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brass';

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getPayments(), getAccounts()])
      .then(([paymentList, accountList]) => {
        if (cancelled) return;
        setPayments(paymentList);
        setAccounts(accountList);
        setStatus('ready');
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(parseApiError(error).message);
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);
  const closeDialog = useCallback(() => setDialogOpen(false), []);

  const hasAccounts = accounts.length > 0;
  const isEmpty = status === 'ready' && payments.length === 0;

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-5">
        <h1 className="font-display text-[44px] leading-[1.1] font-normal tracking-[-0.005em]">Payments</h1>
        {status === 'ready' && hasAccounts && !isEmpty && (
          <button type="button" onClick={() => setDialogOpen(true)} className={`h-12 text-base ${addButton}`}>
            Top up
          </button>
        )}
      </div>

      {status === 'loading' && (
        <p role="status" className="mt-11 text-mist">
          Loading your payments…
        </p>
      )}

      {status === 'error' && (
        <div className="mt-11">
          <p role="alert" className="text-error">
            {loadError}
          </p>
          <button type="button" onClick={reload} className={`mt-3 ${textAction} pl-0 text-brass`}>
            Try again
          </button>
        </div>
      )}

      {isEmpty && (
        <div className="mt-18 max-w-120">
          <h2 className="font-display text-[32px] leading-[1.15] font-normal">No payments yet.</h2>
          <p className="mt-3 max-w-[44ch] text-base leading-[1.6] text-mist">
            Top up an account through Razorpay's test checkout. Each paid top-up is added to the account
            and appears in your transactions as income.
          </p>
          {hasAccounts ? (
            <button
              type="button"
              onClick={() => setDialogOpen(true)}
              className={`mt-7 block h-13 px-7 text-base ${addButton}`}
            >
              Make your first top-up
            </button>
          ) : (
            <p className="mt-5 text-base text-mist">
              You need an{' '}
              <Link to="/accounts" className={inlineLink}>
                account
              </Link>{' '}
              first.
            </p>
          )}
        </div>
      )}

      {status === 'ready' && payments.length > 0 && (
        <ul className="mt-11 border-t border-[#1e3538]">
          {payments.map((payment) => {
            const isPaid = payment.status === 'PAID';
            const when = (payment.paidAt || payment.createdAt).slice(0, 10);
            return (
              <li
                key={payment.id}
                className="grid grid-cols-[1fr_auto] items-center gap-x-6 border-b border-[#1e3538] py-4 sm:grid-cols-[6.5rem_1fr_auto]"
              >
                <div className="col-span-full mb-1 text-sm text-mist sm:col-span-1 sm:mb-0">
                  {formatDate(when)}
                </div>

                <div className="min-w-0">
                  <div className="truncate text-lg font-medium">{payment.accountName}</div>
                  <div className="mt-0.5 truncate text-sm text-mist">
                    {payment.razorpayPaymentId || payment.razorpayOrderId}
                  </div>
                </div>

                <div className="text-right">
                  <div
                    className={`text-xl font-medium tabular-nums ${isPaid ? 'text-income' : 'text-mist line-through'}`}
                  >
                    {isPaid ? '+' : ''}
                    {formatMoney(payment.amount)}
                  </div>
                  <div className={`mt-0.5 text-sm ${isPaid ? 'text-mist' : 'text-error'}`}>
                    {isPaid ? 'Paid' : 'Failed'}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {dialogOpen && <TopUpDialog accounts={accounts} onPaid={reload} onClose={closeDialog} />}
    </>
  );
}