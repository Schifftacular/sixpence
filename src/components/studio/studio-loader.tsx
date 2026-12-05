"use client";
import dynamic from "next/dynamic";

// The studio reads drafts from this device and draws with WebGL, so it only renders in the browser.
export const StudioLoader = dynamic(() => import("./table-studio").then((m) => m.TableStudio), {
  ssr: false,
  loading: () => <div className="fixed inset-0 z-50 grid place-items-center bg-[#1E2430] text-sm text-white/70">Setting the table…</div>,
});
