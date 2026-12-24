import { useState } from 'react';
import { ALBUMS, BOOKS, ESSAYS, LINKS, PHOTOS } from './content';

export type ScreenId = 'now' | 'menu' | 'work' | 'album' | 'photos' | 'writing' | 'reading' | 'about' | 'links';

export interface Entry {
  id: ScreenId;
  index: number;
  /** Which album is open, on the album screen. */
  album?: number;
}

export const MENU: { title: string; screen: ScreenId }[] = [
  { title: 'Now Playing', screen: 'now' },
  { title: 'Work', screen: 'work' },
  { title: 'Photos', screen: 'photos' },
  { title: 'Writing', screen: 'writing' },
  { title: 'Reading', screen: 'reading' },
  { title: 'About', screen: 'about' },
  { title: 'Links', screen: 'links' },
];

const HOME: Entry = { id: 'menu', index: 0 };

function size(entry: Entry): number {
  switch (entry.id) {
    case 'menu': return MENU.length;
    case 'work': return ALBUMS.length;
    case 'album': {
      const album = ALBUMS[entry.album ?? 0];
      return album.tracks.length + (album.url ? 1 : 0);
    }
    case 'photos': return PHOTOS.length;
    case 'writing': return ESSAYS.length;
    case 'reading': return BOOKS.length;
    case 'links': return LINKS.length;
    default: return 1;
  }
}

function open(url: string) {
  if (url.startsWith('mailto:')) window.location.href = url;
  else window.open(url, '_blank', 'noopener');
}

/** The menu stack: where you are, and how the wheel and buttons move you. */
export function usePlayer() {
  // Boots into the song, with the main menu one MENU press away.
  const [stack, setStack] = useState<Entry[]>([HOME, { id: 'now', index: 0 }]);
  const top = stack[stack.length - 1];

  const setIndex = (index: number) => setStack((s) => [...s.slice(0, -1), { ...s[s.length - 1], index }]);
  const push = (entry: Entry) => setStack((s) => [...s, entry]);

  const goTo = (screen: ScreenId) => {
    const at = MENU.findIndex((m) => m.screen === screen);
    setStack([{ ...HOME, index: Math.max(0, at) }, { id: screen, index: 0 }]);
  };

  /** Returns true when the highlight actually moved. */
  const move = (step: number) => {
    const next = Math.min(size(top) - 1, Math.max(0, top.index + step));
    if (next === top.index) return false;
    setIndex(next);
    return true;
  };

  const back = () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s));

  const select = (index = top.index) => {
    switch (top.id) {
      case 'menu':
        setStack([{ ...top, index }, { id: MENU[index].screen, index: 0 }]);
        break;
      case 'work':
        if (index !== top.index) setIndex(index);
        else push({ id: 'album', index: 0, album: index });
        break;
      case 'album': {
        const album = ALBUMS[top.album ?? 0];
        setIndex(index);
        const track = album.tracks[index];
        const url = index === album.tracks.length ? album.url : typeof track === 'object' ? track.url : undefined;
        if (url) open(url);
        break;
      }
      case 'photos':
        setIndex((index + 1) % PHOTOS.length);
        break;
      case 'writing':
        open(ESSAYS[index].url);
        break;
      case 'reading':
        setIndex(index);
        break;
      case 'links':
        setIndex(index);
        open(LINKS[index].url);
        break;
    }
  };

  const parent = stack[stack.length - 2];
  const backTo = parent && (parent.id === 'menu' ? 'Menu' : MENU.find((m) => m.screen === parent.id)?.title);

  return { top, backTo, move, back, select, goTo };
}
