import { useCallback, useEffect, useRef, useState } from 'react';

const DISCORD_ID = '535286543032516608';
// Same key the current homepage uses, so both pages agree on the last song.
const STORE = 'last_played';

export interface Song {
  isPlaying: boolean;
  song: string;
  artist: string;
  trackId?: string;
  albumArt?: string;
  /** A clip to play out loud. The link expires, so it isn't saved. */
  preview?: string;
  start?: number;
  end?: number;
}

const FALLBACK: Song = {
  isPlaying: false,
  song: 'Good Life',
  artist: 'Kanye West; T-Pain',
  trackId: '4ZPdLEztrlZqbJkgHNw54L',
  albumArt: 'https://i.scdn.co/image/ab67616d0000b27326f7f19c7f0381e56156c94a',
};

/** Straight from Spotify, by way of api/spotify.ts. Null when that isn't working. */
async function fromSpotify(): Promise<Song | null> {
  try {
    const res = await fetch('/api/spotify');
    return res.ok ? await res.json() : null;
  } catch {
    // `npm run dev` doesn't run the function, so it lands here.
    return null;
  }
}

/** By way of Discord (Lanyard). Null when nothing is playing or Discord is closed. */
async function fromDiscord(): Promise<Song | null> {
  const res = await fetch(`https://api.lanyard.rest/v1/users/${DISCORD_ID}`);
  const spotify = (await res.json()).data?.spotify;
  if (!spotify) return null;
  return {
    isPlaying: true,
    song: spotify.song,
    artist: spotify.artist,
    trackId: spotify.track_id,
    albumArt: spotify.album_art_url,
    start: spotify.timestamps?.start,
    end: spotify.timestamps?.end,
  };
}

declare global {
  interface Window {
    /** The request index.html makes before this script has loaded. */
    firstSong?: Promise<Song | null>;
  }
}

/** The longest the page waits for the song, and then for its cover, before showing up without them. */
const SONG_WAIT = 1200;
const COVER_WAIT = 300;
const wait = (ms: number) => new Promise<undefined>((resolve) => setTimeout(resolve, ms));

const remember = (song: Song) => {
  try {
    localStorage.setItem(STORE, JSON.stringify({ ...song, preview: undefined }));
  } catch {
    // Storage is blocked. Nothing to remember then.
  }
};

let first: Song | null | undefined;
let asking: Promise<Song | null> | undefined;

/** Gets the song before anything is drawn, so the player shows up with it and never swaps. */
export async function loadFirstSong() {
  asking = (async () => (await window.firstSong) ?? (await fromDiscord().catch(() => null)))();
  first = await Promise.race([asking, wait(SONG_WAIT)]);
  if (!first) return;
  remember(first);
  if (!first.albumArt) return;
  const cover = new Image();
  cover.src = first.albumArt;
  await Promise.race([cover.decode().catch(() => {}), wait(COVER_WAIT)]);
}

/** What Aidan is playing on Spotify, or the last thing played. */
export function useSong() {
  const [song, setSong] = useState<Song>(() => {
    if (first) return first;
    try {
      const saved = localStorage.getItem(STORE);
      return saved ? { ...JSON.parse(saved), isPlaying: false } : FALLBACK;
    } catch {
      return FALLBACK;
    }
  });

  useEffect(() => {
    let live = true;
    const check = async (early?: Promise<Song | null>) => {
      // A tab nobody is looking at shouldn't use up the Spotify quota.
      if (document.hidden && !early) return;
      try {
        const next = early ? await early : (await fromSpotify()) ?? (await fromDiscord());
        if (!live) return;
        if (!next) {
          setSong((prev) => (prev.isPlaying ? { ...prev, isPlaying: false } : prev));
          return;
        }
        setSong(next);
        remember(next);
      } catch {
        // Offline or blocked: keep showing the last song.
      }
    };
    // The page came up before the first answer did, so pick it up when it lands.
    if (first === undefined) check(asking);
    const again = () => void check();
    const timer = setInterval(again, 30000);
    document.addEventListener('visibilitychange', again);
    return () => {
      live = false;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', again);
    };
  }, []);

  return song;
}

const plain = (text: string) => text.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '');

/** Looks on iTunes, for when the song didn't come with a preview. */
export async function findPreview(song: Song): Promise<string | undefined> {
  const artist = song.artist.split(/[;,]/)[0].trim();
  const term = encodeURIComponent(`${song.song} ${artist}`);
  const res = await fetch(`https://itunes.apple.com/search?term=${term}&entity=song&limit=8`);
  const { results } = (await res.json()) as {
    results: { artistName: string; trackName: string; previewUrl?: string }[];
  };
  const title = plain(song.song.replace(/\s*(\((feat|ft|with)\b.*?\)|- .*)/gi, '') || song.song);
  return results.find(
    (r) => r.previewUrl && plain(r.artistName).includes(plain(artist)) && plain(r.trackName).startsWith(title),
  )?.previewUrl;
}

/** Plays a 30 second preview of the song out loud. */
export function usePreview(song: Song) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const loadedFor = useRef('');
  const [missingFor, setMissingFor] = useState('');
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'missing'>('idle');
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(0.6);
  /** The clip coming out of the speakers, if one is. */
  const [playingUrl, setPlayingUrl] = useState('');

  useEffect(() => {
    const el = new Audio();
    audio.current = el;
    el.ontimeupdate = () => setProgress(el.duration ? el.currentTime / el.duration : 0);
    el.onended = () => {
      setState('idle');
      setPlayingUrl('');
      setProgress(0);
    };
    el.onpause = () => {
      setState('idle');
      setPlayingUrl('');
    };
    el.onplaying = () => {
      setState('playing');
      setPlayingUrl(el.src);
    };
    return () => {
      el.onpause = null;
      el.pause();
    };
  }, []);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
  }, [volume]);

  const key = `${song.song}/${song.artist}`;
  const toggle = useCallback(async () => {
    const el = audio.current;
    if (!el || state === 'loading') return;
    if (state === 'playing') {
      el.pause();
      return;
    }
    try {
      if (loadedFor.current === key) {
        await el.play();
        return;
      }
      setState('loading');
      setProgress(0);
      if (song.preview) {
        try {
          // Straight from the click, because Safari blocks sound that starts later.
          el.src = song.preview;
          await el.play();
          loadedFor.current = key;
          return;
        } catch {
          // Expired or blocked: try iTunes.
        }
      }
      const url = await findPreview(song);
      if (!url) throw new Error('No preview');
      el.src = url;
      await el.play();
      loadedFor.current = key;
    } catch {
      loadedFor.current = '';
      setMissingFor(key);
      setState('missing');
    }
  }, [song, state, key]);

  const playedSeconds = useCallback(() => audio.current?.currentTime ?? 0, []);

  // A new song gets a fresh start.
  return { state: state === 'missing' && missingFor !== key ? 'idle' : state, progress, volume, setVolume, toggle, playingUrl, playedSeconds };
}

export type Preview = ReturnType<typeof usePreview>;
