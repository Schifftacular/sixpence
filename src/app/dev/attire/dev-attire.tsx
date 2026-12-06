"use client";
import { useEffect, useRef } from "react";
import { initialRoom, memberLook, type BridesmaidsRoom, type GroomsmenRoom, type GownRoom, type SuitRoom } from "@/lib/attire/model";
import { AttireStage, type FigureSpec, type SetKey } from "@/components/attire/engine/stage";

export function DevAttire() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const set = (q.get("set") ?? "atelier") as SetKey;
    const st = new AttireStage(ref.current!, set);
    let specs: FigureSpec[] = [];
    if (set === "atelier") { const r = initialRoom("gown") as GownRoom; specs = [{ id: "a", person: r.person, look: { type: "gown", gown: r.gown, bridal: true }, pose: "bouquet" }]; }
    if (set === "tailor") { const r = initialRoom("suit") as SuitRoom; specs = [{ id: "a", person: r.person, look: { type: "suit", suit: r.suit }, pose: "relaxed" }]; }
    if (set === "lineup") {
      const kind = q.get("kind") === "groomsmen" ? "groomsmen" : "bridesmaids";
      const r = initialRoom(kind) as BridesmaidsRoom | GroomsmenRoom;
      specs = r.members.map((m, i) => ({ id: m.id, person: m, pose: kind === "bridesmaids" ? "bouquet" : "relaxed", look: kind === "bridesmaids" ? { type: "gown", gown: memberLook(r as BridesmaidsRoom, i), bridal: false } : { type: "suit", suit: memberLook(r as GroomsmenRoom, i) } }));
    }
    st.setFigures(specs);
    st.jump((q.get("focus") ?? (set === "lineup" ? "group" : "full")) as never);
    (window as unknown as { st: AttireStage }).st = st;
    return () => st.dispose();
  }, []);
  return <div ref={ref} style={{ position: "fixed", inset: 0 }} />;
}
