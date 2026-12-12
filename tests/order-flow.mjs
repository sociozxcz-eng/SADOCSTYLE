// Local simulation only. No network, payments, customer data or fulfillment.
import assert from 'node:assert/strict';
export function simulateOrder({stock, price, shipping, payment}, previous = 'draft') {
  if (![price, shipping].every(x => Number.isSafeInteger(x) && x >= 0) || price === 0) throw new Error('Invalid quote');
  if (!stock) return {status:'unavailable'};
  const total = price + shipping;
  if (!Number.isSafeInteger(total)) throw new Error('Invalid total');
  if (previous === 'supplier_pending') return {status:previous,total};
  if (payment?.status !== 'approved' || payment?.amount !== total || payment?.currency !== 'COP') return {status:'awaiting_payment',total};
  return {status:'supplier_pending',total};
}
const quote={stock:true,price:50000,shipping:10000};
assert.equal(simulateOrder(quote).status,'awaiting_payment');
assert.equal(simulateOrder({...quote,stock:false}).status,'unavailable');
assert.equal(simulateOrder({...quote,payment:{status:'approved',amount:50000,currency:'COP'}}).status,'awaiting_payment');
assert.equal(simulateOrder({...quote,payment:{status:'approved',amount:60000,currency:'COP'}}).status,'supplier_pending');
assert.throws(()=>simulateOrder({...quote,shipping:-1}));
console.log('Sandbox assertions passed');
// Production requires authenticated server-side quotes, verified payment webhooks,
// durable idempotency, authorized merchant account, and supplier agreement.
