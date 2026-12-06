"use client";
import { AttireHubLoader, AttireRoomLoader } from "@/components/attire/attire-loader";
import type { Kind } from "@/lib/attire/model";

export function DevRoom({ kind }: { kind: string | null }) {
  const id = "00000000-0000-4000-8000-000000000001";
  const shared = { drafts: {}, ready: false }; // dev preview: this device only
  if (!kind) return <AttireHubLoader weddingId={id} closeHref="/dev/attire/room" shared={shared} />;
  return (
    <AttireRoomLoader weddingId={id} kind={kind as Kind} closeHref="/dev/attire/room" planHref="/dev/attire/room"
      weddingDate="2027-06-12" today="2026-12-05" budget={{ target: 1900, committed: 0 }} canEdit shared={shared} />
  );
}
