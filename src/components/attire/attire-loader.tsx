"use client";
import dynamic from "next/dynamic";

// The fitting rooms read drafts kept on this device and draw with WebGL, so they only render in the browser.
const Curtain = ({ label }: { label: string }) => (
  <div className="fixed inset-0 z-50 grid place-items-center bg-[#14161B] text-sm text-white/70">{label}</div>
);
export const AttireRoomLoader = dynamic(() => import("./attire-room").then((m) => m.AttireRoom), {
  ssr: false,
  loading: () => <Curtain label="Opening the fitting room…" />,
});
export const AttireHubLoader = dynamic(() => import("./attire-hub").then((m) => m.AttireHub), {
  ssr: false,
  loading: () => <Curtain label="Opening the fitting rooms…" />,
});
