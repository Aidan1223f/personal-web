import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'framer-motion';
import { ALBUMS, GAME, HOME_PAGE_COLOR } from './content';
import { CoinBack } from './CoinBack';
import { Companion } from './Companion';
import { Screen } from './screens';
import { PANELS } from './shell';
import { usePlayer } from './usePlayer';
import type { MotionStyle } from 'framer-motion';
import type { ScreenId } from './usePlayer';
import { usePreview, useSong } from './useSong';
import { warmImages } from './warm';

/** Degrees of wheel travel per step. */
const NOTCH = 24;
const REST = { x: 7, y: -25 };

let speaker: AudioContext | undefined;
/** The little click the wheel makes. */
function click() {
  try {
    speaker ??= new AudioContext();
    const t = speaker.currentTime;
    const osc = speaker.createOscillator();
    const gain = speaker.createGain();
    osc.type = 'square';
    osc.frequency.value = 1900;
    gain.gain.setValueAtTime(0.025, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.014);
    osc.connect(gain).connect(speaker.destination);
    osc.start(t);
    osc.stop(t + 0.016);
  } catch {
    // No audio here. The wheel still turns.
  }
}

const NAV: { label: string; screen: ScreenId }[] = [
  { label: 'Work', screen: 'work' },
  { label: 'Photos', screen: 'photos' },
  { label: 'Writing', screen: 'writing' },
  { label: 'Reading', screen: 'reading' },
];

export default function Page() {
  const song = useSong();
  const preview = usePreview(song);
  const player = usePlayer();
  const reduceMotion = useReducedMotion();
  const [adjusting, setAdjusting] = useState(false);
  const adjustTimer = useRef(0);
  const [touched, setTouched] = useState(false);

  // Turning the body
  const [flipped, setFlipped] = useState(false);
  const spin = useMotionValue(REST.y);
  const leanX = useSpring(0, { stiffness: 120, damping: 18 });
  const leanY = useSpring(0, { stiffness: 120, damping: 18 });
  const rotateY = useTransform(() => spin.get() + leanY.get());
  const rotateX = useTransform(() => REST.x + leanX.get());
  // Where the light catches the metal. It swings with the turn, faster than the body does.
  const reflectX = useTransform(() => `${50 - 50 * Math.sin((rotateY.get() * Math.PI) / 90)}%`);
  const reflectY = useTransform(() => `${50 + rotateX.get() * 3.4}%`);
  // Edge-on, the body casts a narrower shadow.
  const shadowWidth = useTransform(() => 0.3 + 0.7 * Math.abs(Math.cos((rotateY.get() * Math.PI) / 180)));
  const frontShown = useTransform(() => (Math.cos((rotateY.get() * Math.PI) / 180) > 0 ? 'visible' : 'hidden'));
  // Almost side on, what's on each face shrinks to a few jagged pixels, so leave it out.
  const detailShown = useTransform(() => (Math.abs(Math.cos((rotateY.get() * Math.PI) / 180)) > 0.08 ? 'visible' : 'hidden'));
  const backShown = useTransform(() => (Math.cos((rotateY.get() * Math.PI) / 180) > 0 ? 'hidden' : 'visible'));
  const grab = useRef<{ x: number; from: number } | null>(null);

  const settle = (back: boolean) => {
    // Nearest full turn that shows the wanted side.
    const base = back ? 180 : 0;
    const turns = Math.round((spin.get() - REST.y - base) / 360);
    const target = turns * 360 + base + REST.y;
    if (reduceMotion) spin.set(target);
    else animate(spin, target, { type: 'spring', stiffness: 60, damping: 13 });
    setFlipped(back);
  };

  const { top } = player;
  const onSong = top.id === 'now';

  const step = (d: number) => {
    setTouched(true);
    if (onSong) {
      preview.setVolume((v) => Math.min(1, Math.max(0, Math.round((v + d * 0.05) * 20) / 20)));
      setAdjusting(true);
      window.clearTimeout(adjustTimer.current);
      adjustTimer.current = window.setTimeout(() => setAdjusting(false), 1200);
      click();
      return;
    }
    if (player.move(d)) click();
  };

  const select = () => {
    setTouched(true);
    click();
    if (onSong) preview.toggle();
    else player.select();
  };

  const menu = () => {
    setTouched(true);
    click();
    player.back();
  };

  const skip = (d: number) => {
    setTouched(true);
    click();
    // The song is track one. Next up is the work.
    if (onSong) {
      if (d > 0) player.goTo('work');
    } else if (top.id === 'work' && top.index === 0 && d < 0) player.goTo('now');
    else player.move(d);
  };

  const goTo = (screen: ScreenId) => {
    setTouched(true);
    if (flipped) settle(false);
    player.goTo(screen);
  };

  // Turning the wheel: follow the finger's angle around the middle.
  const wheel = useRef<HTMLDivElement>(null);
  const turn = useRef<{ angle: number; travel: number; moved: boolean } | null>(null);
  const justTurned = useRef(false);

  const angleAt = (e: ReactPointerEvent) => {
    const box = wheel.current!.getBoundingClientRect();
    return (Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180) / Math.PI;
  };

  const wheelDown = (e: ReactPointerEvent) => {
    e.stopPropagation();
    justTurned.current = false;
    turn.current = { angle: angleAt(e), travel: 0, moved: false };
  };

  const wheelMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const t = turn.current;
    if (!t || e.buttons === 0) return;
    const angle = angleAt(e);
    const delta = ((angle - t.angle + 540) % 360) - 180;
    t.angle = angle;
    t.travel += delta;
    if (!t.moved && Math.abs(t.travel) > 8) {
      t.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    while (Math.abs(t.travel) >= NOTCH) {
      const d = Math.sign(t.travel);
      t.travel -= d * NOTCH;
      step(d);
    }
  };

  const wheelUp = () => {
    justTurned.current = !!turn.current?.moved;
    turn.current = null;
  };

  const press = (action: () => void) => () => {
    if (justTurned.current) justTurned.current = false;
    else action();
  };

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const onControl = (e.target as HTMLElement).closest?.('a, button');
    const keys: Record<string, () => void> = {
      ArrowDown: () => step(onSong ? -1 : 1),
      ArrowUp: () => step(onSong ? 1 : -1),
      ArrowRight: () => skip(1),
      ArrowLeft: () => skip(-1),
      Escape: menu,
      Backspace: menu,
    };
    if (!onControl) {
      keys.Enter = select;
      keys[' '] = () => (onSong ? preview.toggle() : select());
    }
    const run = keys[e.key];
    if (!run) return;
    e.preventDefault();
    run();
  });

  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    warmImages();
  }, []);

  // Scrolling over the player turns the wheel. Needs a non-passive listener.
  const body = useRef<HTMLDivElement>(null);
  const scrolled = useRef(0);
  const onScroll = useEffectEvent((e: WheelEvent) => {
    e.preventDefault();
    scrolled.current += e.deltaY;
    if (Math.abs(scrolled.current) < 45) return;
    step(Math.sign(scrolled.current));
    scrolled.current = 0;
  });
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    el.addEventListener('wheel', onScroll, { passive: false });
    return () => el.removeEventListener('wheel', onScroll);
  }, []);

  const openAlbum = top.id === 'work' ? ALBUMS[top.index] : top.id === 'album' ? ALBUMS[top.album ?? 0] : null;

  // The object beside the player swaps whenever what's on screen changes.
  const companionKey = top.id === 'album' ? `work-${top.album}` : `${top.id}-${top.id === 'menu' ? 0 : top.index}`;

  return (
    <div
      className={openAlbum?.dark ? 'page page--dark' : 'page'}
      style={{ '--page': openAlbum?.page ?? HOME_PAGE_COLOR } as CSSProperties}
      onPointerMove={(e) => {
        if (reduceMotion || e.pointerType !== 'mouse' || grab.current) return;
        leanY.set((e.clientX / window.innerWidth - 0.5) * 16);
        leanX.set((0.5 - e.clientY / window.innerHeight) * 10);
      }}
    >
      <header className="intro">
        <h1>
          <img className="name name--dark" src="/new/3d-name-dark.webp" alt="Aidan Nguyen Tran" width={1300} height={491} />
          <img className="name name--light" src="/new/3d-name-light.webp" alt="" fetchPriority="low" width={1300} height={491} />
        </h1>
        <p>
          I’m in San Francisco/New York, marketing{' '}
          <a href="https://launchpointhq.com" target="_blank" rel="noopener noreferrer">Launchpoint</a>.
        </p>
      </header>

      <nav className="links" aria-label="Main">
        {NAV.map((item) => (
          <button key={item.screen} type="button" onClick={() => goTo(item.screen)}>{item.label}</button>
        ))}
        <a href={GAME} target="_blank" rel="noopener noreferrer">Game</a>
        <button type="button" onClick={() => goTo('links')}>Links</button>
      </nav>

      <main className="stage">
        <motion.div className="shadow" aria-hidden="true" style={{ x: 'calc(var(--u) * 34)', y: 'calc(var(--u) * 40)', scaleX: shadowWidth }} />
        <motion.div
          ref={body}
          className="player"
          style={{ rotateX, rotateY, '--rx': reflectX, '--ry': reflectY } as MotionStyle}
          onPointerDown={(e) => {
            if ((e.target as HTMLElement).closest('.screen, a')) return;
            grab.current = { x: e.clientX, from: spin.get() };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (grab.current) spin.set(grab.current.from + (e.clientX - grab.current.x) * 0.55);
          }}
          onPointerUp={() => {
            if (!grab.current) return;
            grab.current = null;
            settle(Math.cos(((spin.get() - REST.y) * Math.PI) / 180) < 0);
          }}
          onPointerCancel={() => {
            grab.current = null;
            settle(flipped);
          }}
        >
          {PANELS.map((style, i) => (
            <div key={i} aria-hidden="true" className="panel" style={style} />
          ))}

          <motion.div className="face front" inert={flipped} style={{ visibility: frontShown, '--detail': detailShown } as MotionStyle}>
            <div className="screen" role="region" aria-label="Player screen" aria-live="polite">
              <div className="lcd">
                <Screen entry={top} song={song} preview={preview} adjusting={adjusting} backTo={player.backTo} onBack={menu} onPick={(i) => { setTouched(true); click(); player.select(i); }} />
              </div>
              <div className="glass" aria-hidden="true" />
            </div>

            <div
              ref={wheel}
              className="wheel"
              onPointerDown={wheelDown}
              onPointerMove={wheelMove}
              onPointerUp={wheelUp}
              onPointerCancel={wheelUp}
            >
              <button type="button" className="wheel__menu" onClick={press(menu)}>MENU</button>
              <button type="button" className="wheel__prev" aria-label="Previous" onClick={press(() => skip(-1))}>
                <svg viewBox="0 0 30 16" aria-hidden="true"><path d="M0 0h4v16H0zM16 0v16L5 8zM29 0v16L18 8z" /></svg>
              </button>
              <button type="button" className="wheel__next" aria-label="Next" onClick={press(() => skip(1))}>
                <svg viewBox="0 0 30 16" aria-hidden="true"><path d="M30 0h-4v16h4zM14 0v16l11-8zM1 0v16l11-8z" /></svg>
              </button>
              <button type="button" className="wheel__play" aria-label="Play or pause the song" onClick={press(() => { setTouched(true); click(); preview.toggle(); })}>
                <svg viewBox="0 0 36 16" aria-hidden="true"><path d="M0 0v16l15-8zM22 0h5v16h-5zM31 0h5v16h-5z" /></svg>
              </button>
              <button type="button" className="hub" aria-label="Select" onPointerDown={(e) => { e.stopPropagation(); justTurned.current = false; }} onClick={select} />
            </div>
          </motion.div>

          <motion.div className="face back" inert={!flipped} style={{ visibility: backShown, '--detail': detailShown } as MotionStyle}>
            <CoinBack rotateX={rotateX} rotateY={rotateY} page={openAlbum?.page ?? HOME_PAGE_COLOR} />
          </motion.div>
        </motion.div>

        <p className={touched ? 'hint hint--gone' : 'hint'} aria-hidden="true">
          spin the wheel
          <i />
        </p>
        <Companion
          key={companionKey}
          entry={top}
          song={song}
          spinning={song.isPlaying || preview.state === 'playing'}
          leanX={leanX}
          leanY={leanY}
        />
      </main>

      <button type="button" className="flip" onClick={() => settle(!flipped)}>
        {flipped ? 'Flip to the front' : 'Flip it over'}
      </button>
    </div>
  );
}
