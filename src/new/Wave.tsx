import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { BARS, readLevels } from './levels';
import type { Levels } from './levels';
import { findPreview } from './useSong';
import type { Preview, Song } from './useSong';

let last: { key: string; levels: Promise<Levels> } | undefined;

/** The latest clip's levels are kept, so opening the screen again doesn't download it twice. */
function levelsFor(key: string, find: () => Promise<string | undefined>) {
  if (last?.key !== key) {
    const levels = find().then((url) => {
      if (!url) throw new Error('No clip');
      return readLevels(url);
    });
    last = { key, levels };
  }
  return last.levels;
}

/** Bars that move with the song. With the clip playing they follow it exactly. Otherwise
    they run through the same clip on a loop, since what Aidan hears can't be heard here. */
export function Wave({ song, preview }: { song: Song; preview: Preview }) {
  const box = useRef<HTMLSpanElement>(null);
  const still = useReducedMotion();
  const { playingUrl, playedSeconds } = preview;
  // The end of a clip's link changes all the time, but the start always names the same clip.
  const key = `${song.song}/${song.artist}/${(playingUrl || song.preview || '').split('?')[0]}`;
  const latest = useRef(song);
  useEffect(() => {
    latest.current = song;
  }, [song]);

  useEffect(() => {
    let frame = 0;
    let live = true;
    let levels: Levels | undefined;
    const bars = [...(box.current?.children ?? [])] as HTMLElement[];
    const began = Date.now();

    const draw = () => {
      const { start } = latest.current;
      const elapsed = Math.max(0, (Date.now() - (start ?? began)) / 1000);
      const now = playingUrl ? playedSeconds() : elapsed % (levels?.seconds ?? 30);
      bars.forEach((bar, i) => {
        // Until the clip is read, or when there isn't one, the bars just sway.
        const height = levels ? levels.at(still ? levels.seconds / 2 : now, i) : 0.2 + 0.12 * Math.sin((still ? 0 : elapsed * 2.4) + i * 0.7);
        bar.style.transform = `scaleY(${(0.08 + 0.92 * height).toFixed(3)})`;
      });
      if (!still) frame = requestAnimationFrame(draw);
    };
    draw();
    levelsFor(key, async () => playingUrl || latest.current.preview || findPreview(latest.current)).then(
      (found) => {
        if (!live) return;
        levels = found;
        if (still) draw();
      },
      () => {
        // No clip to follow, so keep swaying.
      },
    );
    return () => {
      live = false;
      cancelAnimationFrame(frame);
    };
  }, [key, playingUrl, playedSeconds, still]);

  return (
    <span ref={box} className="wave" role="img" aria-label={playingUrl ? 'Playing' : 'Aidan is listening to this right now'}>
      {Array.from({ length: BARS }, (_, i) => <i key={i} />)}
    </span>
  );
}
