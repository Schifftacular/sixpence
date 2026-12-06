import { connection } from "next/server";
import { analyticsConfig } from "@/lib/analytics/config";
import { PostHogInit } from "./posthog-init";

// Reads the PostHog token at request time and starts the browser SDK. Renders nothing when unset.
export async function PostHogBoot() {
  await connection();
  const cfg = analyticsConfig();
  if (!cfg) return null;
  return <PostHogInit token={cfg.token} uiHost={cfg.host.replace(".i.posthog.com", ".posthog.com")} appEnv={cfg.appEnv} />;
}
