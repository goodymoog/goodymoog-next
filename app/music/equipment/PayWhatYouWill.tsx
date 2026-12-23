"use client";

import { useEffect, useRef, useState } from "react";
import { parseAmount, suggestedCents } from "./payment";
import styles from "./pay.module.css";

type Props = { slug: string; name: string; downloadUrl: string; version?: string; requirements?: string; };
type Stage = "choose" | "opening" | "checking" | "unlocked";
export default function PayWhatYouWill({slug,name,downloadUrl,version,requirements}:Props) {
  const [amount, setAmount] = useState((suggestedCents / 100).toFixed(2));
  const [stage, setStage] = useState<Stage>("choose");
  const [error, setError] = useState("");
  const [paid, setPaid] = useState(false);
  const busy = useRef(false);
  const lastCheckout = useRef<{amount:number; id:string} | null>(null);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("session_id");
    const c = new AbortController();
    if (id) {
      setStage("checking");
      busy.current = true;
      (async () => {
        try {
          const response = await fetch("/api/equipment/checkout", {
            method:"POST", headers:{"Content-Type":"application/json"},
            body: JSON.stringify({action:"verify",slug,sessionId:id}), signal:c.signal,
          });
          const data = await response.json();
          if (c.signal.aborted) return;
          if (!response.ok || !data.unlocked) throw new Error(data.error || "Could not confirm payment.");
          setPaid(true);
          setStage("unlocked");
        } catch {
          if (c.signal.aborted) return;
          setStage("choose");
          setError("We could not confirm the payment. You can still download free.");
        } finally {
          if (!c.signal.aborted) busy.current = false;
        }
      })();
    }
    function reset(e:PageTransitionEvent) {
      if (e.persisted) {
        activeRequest.current?.abort();
        busy.current = false;
        lastCheckout.current = null;
        setStage(s => s === "opening" ? "choose" : s);
      }
    }
    window.addEventListener("pageshow",reset);
    return () => {c.abort(); activeRequest.current?.abort();window.removeEventListener("pageshow",reset);};
  },[slug]);

  function free() {
    if (busy.current) return;
    setError("");
    setPaid(false);
    setStage("unlocked");
  }

  async function unlock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    setError("");
    const cents = parseAmount(amount);
    if (cents === null) {setError("Enter $0 or $0.50–$1,000.");return;}
    if (cents === 0) {free();return;}
    busy.current = true;
    setStage("opening");
    const c = new AbortController();
    activeRequest.current = c;
    const timeout = window.setTimeout(()=>c.abort(),20000);
    try {
      if (lastCheckout.current?.amount !== cents) lastCheckout.current = {amount:cents,id:crypto.randomUUID()};
      const response = await fetch("/api/equipment/checkout", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body: JSON.stringify({action:"start",slug,amount:cents,requestId:lastCheckout.current.id}),
        signal:c.signal,
      });
      const data = await response.json();
      if (!response.ok || typeof data.url !== "string") throw new Error(data.error || "Checkout unavailable.");
      if (new URL(data.url).origin !== "https://checkout.stripe.com") throw new Error("Invalid checkout.");
      window.location.assign(data.url);
    } catch {
      setError("Couldn't open checkout. Please try again or download free.");
      setStage("choose");
      busy.current = false;
    } finally {window.clearTimeout(timeout);activeRequest.current=null;}
  }

  return (
    <div className={styles.payment}>
      {stage === "unlocked" ? (
        <>
          <p className={styles.status} role="status">{paid ? "Thank you for supporting Goodymoog." : `${name} is ready to download.`}</p>
          <a className={styles.download} href={downloadUrl} download>Download for Mac ↓</a>
        </>
      ) : (
        <>
          <form className={styles.form} onSubmit={unlock} noValidate>
            <label htmlFor={`price-${slug}`}>Pay what you will</label>
            <div className={styles.row}>
              <div className={styles.amount}>
                <span aria-hidden="true">$</span>
                <input id={`price-${slug}`} type="text" inputMode="decimal" aria-label="Amount in US dollars" aria-invalid={!!error} aria-describedby={`hint-${slug}`} value={amount}
                  onChange={e=>setAmount(e.target.value)} disabled={stage!=="choose"} autoComplete="off" maxLength={7}/>
              </div>
              <button className={styles.submit} type="submit" disabled={stage!=="choose"}>
                {stage==="opening" ? "Opening…" : stage==="checking" ? "Checking…" : "Unlock"}
              </button>
            </div>
            <div className={styles.secondary} id={`hint-${slug}`}>
              <span>Suggested $5 USD</span>
              {stage === "choose" ? <a href={downloadUrl} download onClick={free}>Download free</a> : <span className={styles.wait}>Download free</span>}
            </div>
          </form>
          {error && <p role="alert" className={styles.error}>{error}</p>}
        </>
      )}
      <p className={styles.requirements}>{[version&&`v${version}`,requirements].filter(Boolean).join(" · ")}</p>
    </div>
  );
}
