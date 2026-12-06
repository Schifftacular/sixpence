"use client";
// Keeps a studio's working draft in step between this browser and the wedding. See resolve.ts for the rules.
import { useCallback, useEffect, useRef, useState } from "react";
import { loadStudioDraft, saveStudioDraft } from "@/actions/studio-draft";
import { readLocalEntry, resolveBoot, writeLocalEntry, type ServerDraft, type StudioKey } from "./resolve";

export type DraftSource = {
  weddingId: string;
  studio: StudioKey;
  /** localStorage key this studio has always used, so older drafts are found. */
  storageKey: string;
  /** The wedding's copy as the page loaded it. */
  server: ServerDraft | null;
  /** False when drafts can't be kept on the wedding yet; the studio then works from this device only. */
  serverReady: boolean;
  canEdit: boolean;
  /** True when two payloads hold the same design (ignores UI-only fields). */
  same: (a: unknown, b: unknown) => boolean;
};

export type DraftBoot = {
  /** The payload to open with, or null for a fresh start. */
  initial: unknown | null;
  /** A different version found only on this device, offered instead of being dropped. */
  offer: unknown | null;
  syncedAt: string | null;
  /** The payload last known to match the wedding's copy (null: nothing on the wedding yet). */
  synced: unknown | null;
};

const backupKey = (k: string) => `${k}.this-device`;

/** Run once, in the browser, before the studio's first render. */
export function bootDraft(src: DraftSource): DraftBoot {
  let local = null;
  try { local = readLocalEntry(localStorage.getItem(src.storageKey)); } catch { /* storage blocked */ }
  const server = src.serverReady ? src.server : null;
  const b = resolveBoot(local, server, src.same);
  if (b.use === "none") return { initial: null, offer: null, syncedAt: null, synced: null };
  if (b.use === "local") {
    // Nothing (or an older copy) on the wedding: open this device's and let the first save carry it over.
    return { initial: local!.data, offer: null, syncedAt: server?.updatedAt ?? null, synced: server?.data ?? null };
  }
  if (b.offerLocal) {
    try { localStorage.setItem(backupKey(src.storageKey), writeLocalEntry(local!)); } catch { /* storage full */ }
  }
  return { initial: server!.data, offer: b.offerLocal ? local!.data : null, syncedAt: server!.updatedAt, synced: server!.data };
}

type Status = "idle" | "saving" | "saved" | "device-only";

/**
 * Saves `value` (null while there is nothing to keep) to this device right away and to the wedding shortly after.
 * When the studio comes back into view, or every so often while open, picks up a partner's newer copy through
 * onRemote, unless this device has edits the wedding hasn't seen (those win: they are saved next).
 */
export function useStudioDraft(src: DraftSource, boot: DraftBoot, value: unknown | null, onRemote: (data: unknown) => void, onDeviceOnly?: () => void) {
  const syncedAt = useRef(boot.syncedAt);
  const synced = useRef<unknown | null>(boot.synced);
  const current = useRef(value);
  const remote = useRef(onRemote);
  const deviceOnly = useRef(onDeviceOnly);
  const warned = useRef(false);
  const sameRef = useRef(src.same);
  const [status, setStatus] = useState<Status>("idle");
  const [offer, setOffer] = useState<unknown | null>(boot.offer);
  const shared = src.serverReady && src.canEdit;
  const { weddingId, studio, storageKey } = src;

  useEffect(() => { current.current = value; remote.current = onRemote; deviceOnly.current = onDeviceOnly; sameRef.current = src.same; });

  const unsynced = () => current.current != null && (synced.current == null || !sameRef.current(current.current, synced.current));

  // This device: right away.
  useEffect(() => {
    if (value == null) return;
    const t = setTimeout(() => {
      const dirty = synced.current == null || !sameRef.current(value, synced.current);
      try { localStorage.setItem(storageKey, writeLocalEntry({ data: value, savedAt: Date.now(), syncedAt: syncedAt.current, dirty })); } catch { /* storage full or blocked */ }
    }, 250);
    return () => clearTimeout(t);
  }, [value, storageKey]);

  // The wedding: once edits settle.
  useEffect(() => {
    if (value == null || !shared) return;
    if (synced.current != null && sameRef.current(value, synced.current)) return;
    const t = setTimeout(async () => {
      setStatus("saving");
      const r = await saveStudioDraft({ weddingId, studio, data: value }).catch(() => null);
      if (!r?.ok) {
        setStatus("device-only");
        if (!warned.current) { warned.current = true; deviceOnly.current?.(); }
        return;
      }
      syncedAt.current = r.data.updatedAt;
      synced.current = value;
      setStatus("saved");
      // Record on this device that it now matches the wedding.
      try {
        const e = readLocalEntry(localStorage.getItem(storageKey));
        if (e && sameRef.current(e.data, value)) localStorage.setItem(storageKey, writeLocalEntry({ ...e, syncedAt: r.data.updatedAt, dirty: false }));
      } catch { /* storage blocked */ }
    }, 1200);
    return () => clearTimeout(t);
  }, [value, shared, weddingId, studio, storageKey]);

  // A partner's changes: when this tab comes back into view, and every 20 seconds while it is in view.
  const check = useCallback(async () => {
    if (!src.serverReady || document.visibilityState !== "visible") return;
    const r = await loadStudioDraft({ weddingId, studio }).catch(() => null);
    if (!r?.ok || !r.data || r.data.updatedAt === syncedAt.current) return;
    if (unsynced()) return; // this device's edits go up next and win
    syncedAt.current = r.data.updatedAt;
    synced.current = r.data.data;
    if (current.current != null && sameRef.current(current.current, r.data.data)) return;
    remote.current(r.data.data);
  }, [src.serverReady, weddingId, studio]);
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onVis);
    const t = setInterval(() => void check(), 20_000);
    return () => { document.removeEventListener("visibilitychange", onVis); clearInterval(t); };
  }, [check]);

  const dismissOffer = useCallback(() => setOffer(null), []);
  return { status, offer, dismissOffer };
}
