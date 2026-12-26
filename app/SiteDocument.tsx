"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

export default function SiteDocument({
  children, header, footer,
}: {
  children: ReactNode;
  header: ReactNode;
  footer: ReactNode;
}) {
  const archive = useSelectedLayoutSegment() === "memos";
  const [startedInArchive] = useState(archive);

  // Client navigation alone cannot replace a document's response headers.
  // Never mount the archive in a public document, or vice versa.
  useEffect(() => {
    if (archive !== startedInArchive) window.location.reload();
  }, [archive, startedInArchive]);
  if (archive !== startedInArchive) return null;
  if (archive) return <>{children}</>;

  return (
    <>
      <link rel="stylesheet" precedence="default"
        href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" />
      <div className="gm-viewport">
        {header}
        {children}
      </div>
      {footer}
    </>
  );
}
