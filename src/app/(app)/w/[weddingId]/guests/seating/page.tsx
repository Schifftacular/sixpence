import { Suspense } from "react";
import { SeatingBoard, type SeatGuest, type SeatTable } from "@/components/seating/seating-board";
import { Loading, PageTitle } from "@/components/shell/page-bits";
import { PrintButton, PrintOnly } from "@/components/ui/print-bits";
import { createClient } from "@/lib/supabase/server";
import { loadWedding } from "@/lib/wedding";
import { Back } from "@/components/ui/symbols";

// Guests > Seating chart (replica/recon.md F02): who sits where, by tap or drag; prints as a simple chart.
export default function SeatingPage({ params }: PageProps<"/w/[weddingId]/guests/seating">) {
  return <Suspense fallback={<Loading />}><Seating params={params} /></Suspense>;
}

type Row = { id: string; first_name: string; last_name: string | null; is_child: boolean; is_plus_one: boolean; attending: boolean | null; table_id: string | null; sort: number; household: { id: string; name: string } | null };

async function Seating({ params }: { params: Promise<{ weddingId: string }> }) {
  const { weddingId } = await params;
  const ctx = await loadWedding(weddingId);
  const supabase = await createClient();
  const [{ data: rows }, { data: t }] = await Promise.all([
    supabase.from("guest").select("id,first_name,last_name,is_child,is_plus_one,attending,table_id,sort,household(id,name)").eq("wedding_id", weddingId).returns<Row[]>(),
    supabase.from("seating_table").select("id,name,seats,shape").eq("wedding_id", weddingId).order("sort").returns<SeatTable[]>(),
  ]);
  const guests: SeatGuest[] = (rows ?? [])
    .sort((a, b) => (a.household?.name ?? "").localeCompare(b.household?.name ?? "") || a.sort - b.sort)
    .map((g) => ({
      id: g.id, name: g.is_plus_one ? `${g.household?.name.split(/[ &]/)[0] ?? "Their"}'s guest` : [g.first_name, g.last_name].filter(Boolean).join(" "),
      household: g.household?.name ?? "", householdId: g.household?.id ?? g.id, attending: g.attending, isChild: g.is_child, tableId: g.table_id,
    }));
  const tables = t ?? [];
  const coming = guests.filter((g) => g.attending !== false);
  return (
    <div className="page-wide">
      <PrintOnly targetId="seating-print" />
      <Back href={`/w/${weddingId}/guests`} label="Guests" />
      <div className="flex items-start justify-between gap-3">
        <PageTitle sub="Pick a household, then tap their table. People with a clock haven't replied yet.">Seating chart</PageTitle>
        {tables.length > 0 && <PrintButton label="Print" />}
      </div>
      <SeatingBoard weddingId={weddingId} guests={guests} tables={tables} readOnly={ctx.readOnly} />

      <div id="seating-print" className="hidden print:block">
        <h1 className="mb-1 font-display text-3xl">{ctx.wedding.name}: seating</h1>
        <p className="mb-4 text-sm">{coming.filter((g) => g.tableId).length} of {coming.length} guests seated</p>
        <div className="grid grid-cols-3 gap-4">
          {tables.map((tb) => (
            <div key={tb.id} className="break-inside-avoid rounded border border-border p-3">
              <p className="font-semibold">{tb.name}</p>
              <ol className="mt-1 list-decimal pl-5 text-sm">{coming.filter((g) => g.tableId === tb.id).map((g) => <li key={g.id}>{g.name}</li>)}</ol>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
