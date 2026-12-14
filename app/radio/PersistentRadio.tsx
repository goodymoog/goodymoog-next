"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export default function PersistentRadio({
  children
}: {
  children: ReactNode;
}) {
  const pathname = usePathname();
  const onRadio = pathname === "/radio";

  return (
    <div className={onRadio ? "radio-active" : "radio-away"}>
      {children}
    </div>
  );
}
