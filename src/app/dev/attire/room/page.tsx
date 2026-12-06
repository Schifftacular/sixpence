import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DevRoom } from "./dev-room";

// Development-only: a fitting room with a pretend wedding, without sign-in.
export default function Page({ searchParams }: PageProps<"/dev/attire/room">) {
  if (process.env.NODE_ENV === "production") notFound();
  return <Suspense><Inner searchParams={searchParams} /></Suspense>;
}
async function Inner({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  return <DevRoom kind={typeof q.kind === "string" ? q.kind : null} />;
}
