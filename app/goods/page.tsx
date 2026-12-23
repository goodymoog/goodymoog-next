"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import styles from "./goods-gallery.module.css";
import GraphitePreorder from "./GraphitePreorder";

const categories = ["All", "Music", "Clothing", "Objects"] as const;
type Category = (typeof categories)[number];

const goods = [
  {
    name: "Sickwiththeflow",
    category: "Music",
    image: "sickwiththeflow-case",
    alt: "Self-portrait in a green tee in a clear CD jewel case",
    itemId: "sickwiththeflow-cd",
    price: "$10",
  },
  {
    name: "New Mexico",
    category: "Music",
    image: "new-mexico-case",
    alt: "Violet mountain scene in a clear CD jewel case",
    itemId: "new-mexico-cd",
    price: "$10",
  },
  {
    name: "Graphite",
    category: "Objects",
    image: "graphite-burn",
    alt: "Graphite showing Burn from Warp Drive by Théo",
    itemId: null,
    price: null,
  },
] as const;

type CD = Exclude<(typeof goods)[number]["itemId"], null>;

export default function GoodsPage() {
  const [category, setCategory] = useState<Category>("All");
  const [pending, setPending] = useState<CD | null>(null);
  const [failed, setFailed] = useState<CD | null>(null);
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    // A hosted checkout can return to this page from the browser's back cache.
    function reset() {
      request.current?.abort();
      request.current = null;
      setPending(null);
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) reset();
    }
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("pageshow", restore);
      request.current?.abort();
      request.current = null;
    };
  }, []);

  async function buy(itemId: CD) {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(itemId);
    setFailed(null);
    const timer = window.setTimeout(() => controller.abort(), 20000);

    try {
      const response = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Checkout unavailable");
      const data: { url?: unknown } = await response.json();
      if (typeof data.url !== "string" || !data.url.trim()) throw new Error("Missing URL");
      const target = new URL(data.url, window.location.origin);
      if (
        (target.protocol !== "https:" && target.origin !== window.location.origin) ||
        /^\/goods(?:\/purchase)?\/?$/i.test(target.pathname)
      ) {
        throw new Error("Invalid checkout URL");
      }
      if (request.current !== controller) return;
      window.location.assign(target.href);
    } catch {
      if (request.current !== controller) return;
      request.current = null;
      setPending(null);
      setFailed(itemId);
    } finally {
      window.clearTimeout(timer);
    }
  }

  const visible = goods.filter((item) => category === "All" || category === item.category);

  return (
    <main className={styles.page}>
      <h1>Goods</h1>
      <div className={styles.filters} role="group" aria-label="Filter goods">
        {categories.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={category === option}
            aria-controls="goods-list"
            disabled={pending !== null}
            onClick={() => {
              setCategory(option);
              setFailed(null);
            }}
          >
            {option}
          </button>
        ))}
      </div>

      <section className={styles.gallery} id="goods-list" aria-label="Products">
        {visible.length === 0 && (
          <p className={styles.empty} role="status">Clothing coming soon.</p>
        )}
        {visible.map(({ name, itemId, image, alt, price }) => (
          <article key={image} id={itemId === null ? "graphite" : undefined}
            className={itemId === null ? `${styles.product} ${styles.graphite}` : styles.product}>
            {itemId === null ? (
              <a href="/graphite" aria-label="Explore the Graphite player"
                className={`${styles.photo} ${styles.playerLink}`}>
                <picture>
                  <source media="(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
                    srcSet="/images/goods/graphite-turn.webp" />
                  <Image className={styles.player} src={`/images/goods/${image}.webp`}
                    width={576} height={660} alt={alt} loading="eager" unoptimized />
                </picture>
              </a>
            ) : (
              <Image
                className={styles.photo}
                src={`/images/goods/${image}.webp`}
                alt={alt}
                width={1200}
                height={1200}
                unoptimized
              />
            )}
            <h2>{name}</h2>
            {itemId !== null ? (
              <button
                className={styles.buy}
                type="button"
                onClick={() => buy(itemId)}
                disabled={pending !== null}
                aria-label={pending === itemId ? `Opening checkout for ${name}` : `Buy CD · ${price}, ${name}`}
              >
                {pending === itemId ? "Opening checkout…" : `Buy CD · ${price}`}
              </button>
            ) : (
              <div className={styles.actions}>
                <a data-graphite-demo="1" className={styles.tryGraphite} href="/graphite">Try Graphite</a>
                <GraphitePreorder disabled={pending !== null} />
              </div>
            )}
            {itemId !== null && failed === itemId && (
              <p className={styles.error} role="alert">
                Couldn’t open checkout. Please try again.
              </p>
            )}
          </article>
        ))}
      </section>
      <div className={styles.srOnly} role="status" aria-atomic="true">
        {pending ? "Opening checkout…" : visible.length ? `${visible.length} ${visible.length === 1 ? "product" : "products"} shown` : ""}
      </div>
    </main>
  );
}
