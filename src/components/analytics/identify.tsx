"use client";
import posthog from "posthog-js";
import { useEffect } from "react";
import { whenReady } from "@/lib/analytics/client";

// Links browser events to the signed-in person (Supabase user id, never email or name)
// and tags every event with which wedding and role it came from.
export function AnalyticsIdentify({
  userId,
  weddingId,
  role,
  isSample,
}: {
  userId: string | null;
  weddingId: string;
  role: string | null;
  isSample: boolean;
}) {
  useEffect(() => {
    whenReady(() => {
      if (userId && posthog.get_distinct_id() !== userId) posthog.identify(userId, { wedding_role: role });
      posthog.register({ wedding_id: weddingId, wedding_role: role, is_sample_wedding: isSample });
    });
  }, [userId, weddingId, role, isSample]);
  return null;
}
