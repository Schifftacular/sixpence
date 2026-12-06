import { redirect } from "next/navigation";

// Moved in the Dec 2026 restructure (user-flows/app-structure-proposal.md). Old links still work.
export default async function Moved({ params }: PageProps<"/w/[weddingId]/together">) {
  const { weddingId } = await params;
  redirect(`/w/${weddingId}/people`);
}
