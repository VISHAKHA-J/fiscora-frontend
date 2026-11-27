import api from './api.js';

// { accountId, amount } -> { razorpayOrderId, keyId, amountPaise, currency, accountName }
export const createOrder = (payload) => api.post('/api/payments/orders', payload).then((res) => res.data);

// { razorpayOrderId, razorpayPaymentId, razorpaySignature } -> the payment, now PAID
export const verifyPayment = (payload) => api.post('/api/payments/verify', payload).then((res) => res.data);

export const getPayments = () => api.get('/api/payments').then((res) => res.data);