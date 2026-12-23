"use client";

import { useState } from "react";
import Image from "next/image";
import styles from "./goods-gallery.module.css";

const products = [
  {
    name: "Sickwiththeflow",
    category: "Music",
    price: "$10",
    image: "sickwiththeflow.webp",
  },
  {
    name: "New Mexico",
    category: "Music",
    price: "$10",
    image: "new-mexico.webp",
  },
  {
    name: "Goodymoog T-shirt",
    category: "Clothing",
    price: "Coming soon",
    image: "goodymoog-shirt.webp",
  },
  {
    name: "Graphite",
    category: "Objects",
    price: "Coming soon",
    image: "graphite.webp",
  },
];

export default function GoodsPage() {
  const [filter, setFilter] = useState("All");
  const [selected, setSelected] =
    useState<(typeof products)[number] | null>(null);

  return (
    <main className={styles.page}>
      <div className={styles.heading}>
        <h1>Goods</h1>

        <div className={styles.filters}>
          {["All", "Music", "Clothing", "Objects"].map(
            category => (
              <button
                key={category}
                className={filter === category ? styles.active : ""}
                onClick={() => {
                  setFilter(category);
                  setSelected(null);
                }}
              >
                {category}
              </button>
            )
          )}
        </div>
      </div>

      {selected ? (
        <>
          <button
            className={styles.back}
            onClick={() => setSelected(null)}
          >
            ← Goods
          </button>

          <div className={styles.detail}>
            <Image
              src={`/images/goods/${selected.image}`}
              alt={selected.name}
              width={627}
              height={627}
            />
            <div>
              <h2>{selected.name}</h2>
              <p>{selected.price}</p>
              {selected.category === "Music" && (
                <a href="/goods/purchase">Purchase ↗</a>
              )}
            </div>
          </div>
        </>
      ) : (
        <div className={styles.gallery}>
          {products
            .filter(p =>
              filter === "All" || p.category === filter
            )
            .map(product => (
              <button
                key={product.name}
                className={styles.product}
                onClick={() => setSelected(product)}
              >
                <Image
                  src={`/images/goods/${product.image}`}
                  alt={product.name}
                  width={627}
                  height={627}
                />
                <span>{product.name}</span>
                <small>{product.price}</small>
              </button>
            ))}
        </div>
      )}
    </main>
  );
}
