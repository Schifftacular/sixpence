import { redirect } from "next/navigation";

// Merged into one page per category (/c/[key]) in the Dec 2026 restructure. Old links still work.
export default async function Moved({ params }: PageProps<"/w/[weddingId]/vendors/category/[key]">) {
  const { weddingId, key } = await params;
  redirect(`/w/${weddingId}/c/${key}`);
}
