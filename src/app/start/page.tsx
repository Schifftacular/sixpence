import { StartFlow } from "@/components/start/start-flow";
import { supabaseConfigured } from "@/lib/env";
import { BookBand } from "@/components/shell/book-band";

export const metadata = { title: "Start planning" };

// Three questions, no account needed. The plan preview runs in the browser; saving needs Google sign-in.
export default function StartPage() {
  return (
    <div className="book-ground flex min-h-dvh flex-1 flex-col">
      <BookBand />
      <main className="book-page flex min-w-0 flex-1 flex-col px-4 py-10 sm:px-6">
        <div className="mx-auto w-full max-w-xl"><StartFlow supabaseReady={supabaseConfigured} /></div>
      </main>
    </div>
  );
}
