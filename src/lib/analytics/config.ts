import "server-only";

// PostHog settings, read at request time (not baked in at build) so the same Docker image
// works with or without analytics. The project token is public by design, like the Supabase publishable key.
export type AnalyticsConfig = { token: string; host: string; appEnv: string };

let warned = false;

export function analyticsConfig(): AnalyticsConfig | null {
  const token = process.env.POSTHOG_PROJECT_TOKEN ?? process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN ?? "";
  const host = process.env.POSTHOG_HOST ?? process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "";
  if (!token || !host) {
    if (process.env.NODE_ENV === "development" && !warned) {
      warned = true;
      const missing = !token ? "POSTHOG_PROJECT_TOKEN" : "POSTHOG_HOST";
      console.error(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    return null;
  }
  return { token, host: host.replace(/\/+$/, ""), appEnv: process.env.APP_ENV ?? "development" };
}

/** PostHog's static assets live on a sibling host: us.i.posthog.com → us-assets.i.posthog.com. */
export function assetsHost(host: string) {
  return host.replace(/^https:\/\/(us|eu)\.i\.posthog\.com$/, "https://$1-assets.i.posthog.com");
}
