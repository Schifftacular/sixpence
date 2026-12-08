import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Loading } from "@/components/shell/page-bits";
import { OLD_GUIDE_TOPIC } from "@/lib/explore/feeds/rss";

// The old in-house guides are gone; their links land on the matching advice topic.
export default function GuidePage({ params }: PageProps<"/w/[weddingId]/explore/guides/[slug]">) {
  return <Suspense fallback={<Loading />}><Go params={params} /></Suspense>;
}

async function Go({ params }: Pick<PageProps<"/w/[weddingId]/explore/guides/[slug]">, "params">): Promise<null> {
  const { weddingId, slug } = await params;
  const topic = OLD_GUIDE_TOPIC[slug];
  redirect(`/w/${weddingId}/explore/guides${topic ? `?topic=${topic}` : ""}`);
}
