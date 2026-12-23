import { redirect } from "next/navigation";

// Keep saved links working without exposing the old catalog.
export default function LegacyGoodsPage() {
  redirect("/goods");
}
