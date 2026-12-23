"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./goods-gallery.module.css";

// Optional existing Stripe Payment Link (public URL only).
const checkoutUrl = process.env.NEXT_PUBLIC_GRAPHITE_CHECKOUT_URL_79?.trim();
function paymentUrl(value: unknown, hostedSession = false): string | null {
  if (typeof value !== "string" || !value) return null;
  try {
    const url = new URL(value);
    const allowed = hostedSession ? "https://checkout.stripe.com" : "https://buy.stripe.com";
    return url.origin === allowed && url.pathname !== "/" && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export default function GraphitePreorder({ disabled }: { disabled: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    function restore(e: PageTransitionEvent) {
      if (e.persisted) {
        request.current?.abort();
        request.current = null;
        setBusy(false);
      }
    }
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pageshow", restore);
      request.current?.abort();
      request.current = null;
    };
  }, []);

  async function preorder() {
    if (disabled || request.current) return;
    setError(false);
    const link = paymentUrl(checkoutUrl);
    if (link) {
      window.location.assign(link);
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch("/api/graphite/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: crypto.randomUUID() }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Checkout unavailable");
      const data: { url?: unknown } = await response.json();
      const url = paymentUrl(data.url, true);
      if (!url) throw new Error("Invalid checkout link");
      if (request.current === controller) window.location.assign(url);
    } catch {
      if (request.current === controller) {
        request.current = null;
        setBusy(false);
        setError(true);
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }

  return (
    <div className={styles.graphitePreorder}>
      <button type="button" className={styles.buy} disabled={disabled || busy}
        onClick={preorder} aria-label="Pre-order Graphite for 79 US dollars; includes Warp Drive">
        {busy ? "Opening checkout…" : "Pre-order · $79"}
      </button>
      <p className={styles.graphiteIncludes}>Includes <em>Warp Drive</em></p>
      {error && <p className={styles.graphiteError} role="alert">Checkout unavailable. Please try again.</p>}
    </div>
  );
}
