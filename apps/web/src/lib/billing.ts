// Public Stripe Payment Link for PAWBIT Premium. Override at build time with
// VITE_STRIPE_PAYMENT_LINK if the Stripe dashboard link changes.
const DEFAULT_PAYMENT_LINK = 'https://buy.stripe.com/00waEY5IrcHs5p9fSZ1ZS04';

export const PAYMENT_LINK = String((import.meta as any).env?.VITE_STRIPE_PAYMENT_LINK || DEFAULT_PAYMENT_LINK).trim();

/** Adds the signed-in account to the Payment Link so the webhook can match the payment. */
export function paymentLinkUrl(opts?: { userId?: string | null; email?: string | null }): string {
  if (!PAYMENT_LINK) return '';
  try {
    const url = new URL(PAYMENT_LINK);
    if (opts?.userId) url.searchParams.set('client_reference_id', opts.userId);
    if (opts?.email) url.searchParams.set('prefilled_email', opts.email);
    return url.toString();
  } catch {
    return '';
  }
}
