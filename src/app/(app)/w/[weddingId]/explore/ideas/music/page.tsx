import { Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { SaveToBoard } from "@/components/boards/board-forms";
import { Credit, IdeasHeader, PostList } from "@/components/ideas/idea-bits";
import { Loading } from "@/components/shell/page-bits";
import { musicPosts } from "@/lib/explore/feeds/blogs";
import { deezerPreview, listenLinks, searchSongs, SONG_LISTS, type Song } from "@/lib/explore/feeds/music";
import { loadWedding } from "@/lib/wedding";

export default function MusicPage({ params, searchParams }: PageProps<"/w/[weddingId]/explore/ideas/music">) {
  return <Suspense fallback={<Loading />}><Music params={params} searchParams={searchParams} /></Suspense>;
}

async function Music({ params, searchParams }: { params: Promise<{ weddingId: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { weddingId } = await params;
  const sp = await searchParams;
  const ctx = await loadWedding(weddingId);
  const base = `/w/${weddingId}/explore/ideas/music`;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const list = SONG_LISTS.find((l) => l.key === sp.list) ?? SONG_LISTS[0];
  const songs = q ? await searchSongs(q) : list.songs;
  return (
    <div className="page-wide">
      <IdeasHeader weddingId={weddingId} shelf="music" title="Music" sub="Song ideas for each moment. Listen to a preview, then save the ones you like for your band or DJ." />
      <nav aria-label="Moment" className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 @split:mx-0 @split:flex-wrap @split:overflow-visible @split:px-0">
        {SONG_LISTS.map((l) => <Link key={l.key} href={`${base}?list=${l.key}`} className={`chip chip-toggle shrink-0 ${!q && l.key === list.key ? "chip-success" : ""}`}>{l.name}</Link>)}
      </nav>
      <form action={base} className="mb-4 flex gap-2" role="search">
        <label htmlFor="song-q" className="sr-only">Find a song</label>
        <input id="song-q" name="q" defaultValue={q} className="input flex-1" placeholder="Find a song or artist" maxLength={80} />
        <button className="btn-icon btn-icon-primary size-11" aria-label="Search" title="Search"><Search size={18} strokeWidth={2} aria-hidden /></button>
      </form>
      {!q && (
        <section className="mb-6">
          <h2 className="h-section mb-2">Song lists from wedding blogs</h2>
          <Suspense fallback={<p className="text-sm text-text-muted">Reading the blogs…</p>}>
            <BlogLists weddingId={weddingId} readOnly={ctx.readOnly} />
          </Suspense>
        </section>
      )}
      {!q && <h2 className="h-section mb-2">Listen: {list.name.toLowerCase()}</h2>}
      {songs.length === 0 ? <p className="text-sm text-text-muted">No songs found{q ? ` for “${q}”` : ""}.</p> : (
        <ul className="grid gap-2 @split:grid-cols-2">
          {songs.map((s) => <SongRow key={`${s.title}|${s.artist}`} song={s} weddingId={weddingId} readOnly={ctx.readOnly} moment={q ? "Song idea" : list.name} />)}
        </ul>
      )}
      <Credit>Song lists are headlines and links from blogs&apos; public RSS feeds. Song search from <a className="underline" href="https://musicbrainz.org" target="_blank" rel="noopener noreferrer">MusicBrainz</a>. 30-second previews from <a className="underline" href="https://www.deezer.com" target="_blank" rel="noopener noreferrer">Deezer</a>, played from their servers.</Credit>
    </div>
  );
}

async function SongRow({ song, weddingId, readOnly, moment }: { song: Song; weddingId: string; readOnly: boolean; moment: string }) {
  const p = await deezerPreview(song);
  const l = listenLinks(song);
  return (
    <li className="card card-pad flex flex-wrap items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element -- album art from Deezer, hotlinked */}
      {p.cover ? <img src={p.cover} alt="" width={48} height={48} className="size-12 rounded" /> : <span className="size-12 rounded bg-primary-soft" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="font-medium">{song.title}</p>
        <p className="text-xs text-text-muted">{song.artist}{song.year ? ` · ${song.year}` : ""} · <a className="underline" href={l.apple} target="_blank" rel="noopener noreferrer">Apple Music</a> · <a className="underline" href={l.spotify} target="_blank" rel="noopener noreferrer">Spotify</a> · <a className="underline" href={l.youtube} target="_blank" rel="noopener noreferrer">YouTube</a></p>
      </div>
      {p.preview && <audio controls preload="none" src={p.preview} className="h-8 w-full sm:w-56" aria-label={`Preview of ${song.title}`} />}
      {!readOnly && <SaveToBoard weddingId={weddingId} compact item={{ kind: "note", title: `${song.title} · ${song.artist}`.slice(0, 200), note: moment, categoryKey: "music" }} />}
    </li>
  );
}

async function BlogLists({ weddingId, readOnly }: { weddingId: string; readOnly: boolean }) {
  const posts = await musicPosts(6);
  if (!posts.length) return <p className="text-sm text-text-muted">No new song lists in the blogs&apos; feeds right now.</p>;
  return <PostList posts={posts} weddingId={weddingId} readOnly={readOnly} categoryKey="music" />;
}
