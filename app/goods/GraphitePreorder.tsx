"use client";

import styles from "./goods-gallery.module.css";

// A Stripe Payment Link is public; it is not an API key.
const checkoutUrl = process.env.NEXT_PUBLIC_GRAPHITE_CHECKOUT_URL?.trim();

function isPaymentLink(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.origin === "https://buy.stripe.com" &&
      url.pathname !== "/" && !url.username && !url.password;
  } catch {
    return false;
  }
}

export default function GraphitePreorder({ disabled }: { disabled: boolean }) {
  const ready = isPaymentLink(checkoutUrl);
  return (
    <div className={styles.graphitePreorder}>
      {ready && !disabled ? (
        <a className={styles.graphiteBuy} href={checkoutUrl} aria-label="Pre-order Graphite for 249 US dollars">
          Pre-order · $249
        </a>
      ) : (
        <button
          className={styles.graphiteBuy}
          type="button"
          disabled
          aria-label={ready ? "Pre-order Graphite for 249 US dollars" : "Graphite pre-orders are not yet open"}
        >
          Pre-order · $249
        </button>
      )}
      <p className={styles.graphiteIncludes}>Includes <em>Warp Drive</em></p>
      {!ready && <p className={styles.graphiteAvailability}>Pre-orders not yet open.</p>}
    </div>
  );
}
