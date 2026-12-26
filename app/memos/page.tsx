import type { Metadata } from 'next';
import { connection } from 'next/server';
import Archive from './Archive';
export const metadata: Metadata = { title: 'Memos', robots: { index: false, follow: false, nocache: true }, referrer: 'no-referrer' };
export default async function Page() {
  // The content policy and the framework scripts need a fresh nonce per request.
  await connection();
  return <Archive/>;
}
