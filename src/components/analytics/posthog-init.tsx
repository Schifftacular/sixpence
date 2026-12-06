"use client";
import posthog from "posthog-js";
import { useEffect } from "react";
import { markReady } from "@/lib/analytics/client";

// Pages guests see (public RSVP) are never tracked or recorded.
const UNTRACKED = /^\/rsvp(\/|$)/;

export function PostHogInit({ token, uiHost, appEnv }: { token: string; uiHost: string; appEnv: string }) {
  useEffect(() => {
    if (posthog.__loaded) return;
    posthog.init(token, {
      api_host: "/ingest", // first-party proxy (src/app/ingest) so blockers don't drop events
      ui_host: uiHost,
      defaults: "2026-05-30",
      person_profiles: "identified_only",
      // Privacy: the app shows real guest names and amounts. Never send on-screen text.
      mask_all_text: true,
      mask_all_element_attributes: true,
      session_recording: { maskAllInputs: true, maskTextSelector: "*" },
      capture_exceptions: true,
      enable_recording_console_log: false, // console lines can carry data
      before_send: (event) => {
        if (!event) return null;
        if (typeof window !== "undefined" && UNTRACKED.test(window.location.pathname)) return null;
        // Drop query strings (search terms, tokens) from URLs.
        for (const key of ["$current_url", "$referrer", "$initial_current_url"] as const) {
          const v = event.properties?.[key];
          if (typeof v === "string" && v.includes("?")) event.properties[key] = v.split("?")[0];
        }
        return event;
      },
    });
    posthog.register({ app: "sixpence", app_env: appEnv });
    markReady();
  }, [token, uiHost, appEnv]);
  return null;
}
