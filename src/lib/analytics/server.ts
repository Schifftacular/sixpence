import "server-only";
import { PostHog } from "posthog-node";
import { analyticsConfig } from "./config";

// Server-side usage events. Privacy rule: properties are ids, kinds, counts and flags only.
// Never names, amounts, notes, addresses, emails or anything a person typed.
export type SafeProps = Record<string, string | number | boolean | null | undefined>;

let client: PostHog | null | undefined;

function getClient() {
  if (client !== undefined) return client;
  const cfg = analyticsConfig();
  client = cfg ? new PostHog(cfg.token, { host: cfg.host, flushAt: 20, flushInterval: 5000 }) : null;
  return client;
}

/** Record one server-side event for a signed-in person. Never throws: analytics must not break a save. */
export function track(distinctId: string | null | undefined, event: string, props: SafeProps = {}) {
  try {
    const ph = getClient();
    if (!ph || !distinctId) return;
    ph.capture({
      distinctId,
      event,
      properties: { app: "sixpence", app_env: process.env.APP_ENV ?? "development", source: "server", ...props },
    });
  } catch {
    // ignore
  }
}

/** Anonymous server event (e.g. a guest RSVP): no person profile is created. */
export function trackAnonymous(event: string, props: SafeProps = {}) {
  try {
    const ph = getClient();
    if (!ph) return;
    ph.capture({
      distinctId: `anon-${crypto.randomUUID()}`,
      event,
      properties: { app: "sixpence", app_env: process.env.APP_ENV ?? "development", source: "server", $process_person_profile: false, ...props },
    });
  } catch {
    // ignore
  }
}
