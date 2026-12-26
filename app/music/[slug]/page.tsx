import { notFound, redirect } from "next/navigation";

export default async function MusicSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  // Keep the original game bookmark working alongside the Music directory.
  if (slug === "galaga") redirect("/game");
  notFound();
}
