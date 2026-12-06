"use client";
import posthog from "posthog-js";

// Browser-side helpers. Calls made before PostHog has started (effects can run before the
// root-layout init) are queued and replayed once it is ready. Without a token, nothing runs.
let queue: Array<() => void> | null = [];

export function markReady() {
  const q = queue ?? [];
  queue = null;
  for (const fn of q) fn();
}

export function whenReady(fn: () => void) {
  if (queue) {
    if (queue.length < 50) queue.push(fn);
  } else if (posthog.__loaded) {
    fn();
  }
}

/** Fire-and-forget browser event. Privacy rule: ids, kinds, counts and flags only, never names, amounts or typed text. */
export function capture(event: string, props: Record<string, string | number | boolean | null> = {}) {
  whenReady(() => posthog.capture(event, props));
}

export function resetAnalytics() {
  whenReady(() => posthog.reset());
}
