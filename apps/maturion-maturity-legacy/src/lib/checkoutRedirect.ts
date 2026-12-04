/** Accept only HTTPS Stripe Checkout sessions returned by the checkout function. */
export function checkoutRedirectUrl(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Invalid checkout destination');
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com' ||
      url.port || url.username || url.password) {
    throw new Error('Invalid checkout destination');
  }
  return url.href;
}
