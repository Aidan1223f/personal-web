import { Fragment, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { ALBUMS, BOOKS, ESSAYS, LINKS, PHOTOS } from './content';
import type { Album } from './content';
import type { Preview, Song } from './useSong';
import type { Entry, ScreenId } from './usePlayer';
import { MENU } from './usePlayer';
import { Wave } from './Wave';

export function Cover({ album }: { album: Album }) {
  return (
    <span className={`cover cover--${album.id}`} style={{ background: album.cover }}>
      <img src={album.art} alt="" draggable={false} />
      {album.id !== 'lockd' && <b>{album.name}</b>}
    </span>
  );
}

function StatusBar({ title, playing, backTo, onBack }: { title: string; playing: boolean; backTo?: string; onBack: () => void }) {
  return (
    <div className="status">
      {backTo && (
        <button type="button" className="status__back" aria-label={`Back to ${backTo}`} onClick={onBack}>
          <i aria-hidden="true" />
          {backTo}
        </button>
      )}
      <span className={backTo ? 'status__title status__title--mid' : 'status__title'}>{title}</span>
      <span className="status__icons" aria-hidden="true">
        <i className={playing ? 'status__play' : 'status__pause'} />
        <i className="status__battery" />
      </span>
    </div>
  );
}

function List({
  items,
  index,
  onPick,
}: {
  items: { title: string; detail?: string; arrow?: boolean; icons?: { src: string; name: string }[] }[];
  index: number;
  onPick: (i: number) => void;
}) {
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Scroll the little list only, never the page around it.
    const el = active.current;
    const box = el?.closest<HTMLElement>('.list');
    if (!el || !box) return;
    if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop;
    else if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight;
    }
  }, [index]);
  return (
    <ul className="list">
      {items.map((item, i) => (
        <li key={item.title}>
          <button
            type="button"
            tabIndex={-1}
            ref={i === index ? active : undefined}
            className={i === index ? 'row row--on' : 'row'}
            aria-current={i === index}
            onClick={() => onPick(i)}
          >
            <span>
              {item.title}
              {item.icons?.map((icon, n) => (
                <Fragment key={icon.name}>
                  {n > 0 ? ' + ' : ' '}
                  <img className="row__icon" src={icon.src} alt={icon.name} draggable={false} />
                </Fragment>
              ))}
            </span>
            {item.detail && <small>{item.detail}</small>}
            {item.arrow && <i className="row__arrow" aria-hidden="true" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Flow({
  covers,
  index,
  onPick,
  title,
  detail,
}: {
  covers: { key: string; label: string; node: ReactNode }[];
  index: number;
  onPick: (i: number) => void;
  title: string;
  detail: string;
}) {
  return (
    <div className="flow">
      <div className="flow__stage">
        {covers.map((cover, i) => {
          const d = i - index;
          const side = Math.sign(d);
          return (
            <button
              key={cover.key}
              type="button"
              tabIndex={-1}
              aria-label={cover.label}
              aria-current={d === 0}
              className="flow__cover"
              style={
                {
                  '--x': d === 0 ? 0 : side * (0.62 + (Math.abs(d) - 1) * 0.3),
                  '--z': d === 0 ? 0 : -1,
                  '--turn': `${side * -62}deg`,
                  zIndex: 20 - Math.abs(d),
                  visibility: Math.abs(d) > 4 ? 'hidden' : 'visible',
                } as CSSProperties
              }
              onClick={() => onPick(i)}
            >
              {cover.node}
            </button>
          );
        })}
      </div>
      <p className="flow__title">{title}</p>
      <p className="flow__detail">{detail}</p>
    </div>
  );
}

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

function NowPlaying({ song, preview, adjusting }: { song: Song; preview: Preview; adjusting: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  const live = song.isPlaying && !!song.start && !!song.end;
  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live]);

  const hearing = preview.state === 'playing' || preview.progress > 0;
  let position = 0;
  let left = '';
  let right = '';
  if (hearing) {
    position = preview.progress;
    left = clock(preview.progress * 30);
    right = `-${clock(30 - preview.progress * 30)}`;
  } else if (live) {
    const total = (song.end! - song.start!) / 1000;
    const at = Math.min(total, Math.max(0, (now - song.start!) / 1000));
    position = at / total;
    left = clock(at);
    right = `-${clock(total - at)}`;
  }

  let status = song.isPlaying || preview.playingUrl ? '' : 'Last thing I played';
  if (preview.state === 'loading') status = 'Finding the song…';
  if (preview.state === 'missing') status = 'No preview for this one';

  return (
    <div className="now">
      <div className="now__top">
        <div className="now__art">{song.albumArt && <img src={song.albumArt} alt="Album cover" draggable={false} />}</div>
        <div className="now__words">
          <strong>{song.song}</strong>
          <span>{song.artist.split(/;\s*/).join(', ').replaceAll('-', '\u2011')}</span>
          {status ? <em>{status}</em> : <Wave song={song} preview={preview} />}
        </div>
      </div>
      <div className="now__bar">
        {adjusting ? (
          <>
            <span>Vol</span>
            <div className="bar"><i style={{ width: `${preview.volume * 100}%` }} /></div>
            <span>{Math.round(preview.volume * 100)}</span>
          </>
        ) : left ? (
          <>
            <span>{left}</span>
            <div className="bar"><i style={{ width: `${position * 100}%` }} /></div>
            <span>{right}</span>
          </>
        ) : (
          <p>Press play to hear it</p>
        )}
      </div>
    </div>
  );
}

function MenuPreview({ screen, song }: { screen: ScreenId; song: Song }) {
  const src: Partial<Record<ScreenId, string | undefined>> = {
    now: song.albumArt,
    photos: '/new/whitney.webp',
    reading: '/new/alchemist.webp',
    writing: '/new/zion.webp',
    about: '/new/me.webp',
    links: '/new/bigsur.webp',
  };
  return (
    <div className="split__art" key={screen}>
      {screen === 'work' ? <Cover album={ALBUMS[0]} /> : <img src={src[screen]} alt="" draggable={false} />}
    </div>
  );
}

export function Screen({
  entry,
  song,
  preview,
  adjusting,
  onPick,
  backTo,
  onBack,
}: {
  entry: Entry;
  song: Song;
  preview: Preview;
  adjusting: boolean;
  onPick: (i: number) => void;
  /** Name of the screen one step up. Missing on the main menu. */
  backTo?: string;
  onBack: () => void;
}) {
  const { id, index } = entry;
  const album = ALBUMS[entry.album ?? 0];
  let title = '';
  let body: ReactNode = null;

  switch (id) {
    case 'now':
      title = 'Now Playing';
      body = <NowPlaying song={song} preview={preview} adjusting={adjusting} />;
      break;
    case 'menu':
      title = 'Aidan';
      body = (
        <div className="split">
          <List items={MENU.map((m) => ({ title: m.title, arrow: true }))} index={index} onPick={onPick} />
          <MenuPreview screen={MENU[index].screen} song={song} />
        </div>
      );
      break;
    case 'work': {
      const current = ALBUMS[index];
      title = 'Work';
      body = (
        <Flow
          covers={ALBUMS.map((a) => ({ key: a.id, label: `${a.name}, ${a.role}`, node: <Cover album={a} /> }))}
          index={index}
          onPick={onPick}
          title={current.name}
          detail={[current.role, current.year !== 'Now' && current.year].filter(Boolean).join(', ')}
        />
      );
      break;
    }
    case 'album':
      title = album.name;
      body = (
        <div className="album">
          <div className="album__head">
            <Cover album={album} />
            <div>
              <strong>{album.name}</strong>
              <span>{album.role}</span>
              <span>{album.year !== 'Now' && album.year}</span>
            </div>
          </div>
          <List
            items={[
              ...album.tracks.map((t) => (typeof t === 'string' ? { title: t } : { ...t, arrow: !!t.url })),
              ...(album.url ? [{ title: `Visit ${album.name}`, arrow: true }] : []),
            ]}
            index={index}
            onPick={onPick}
          />
        </div>
      );
      break;
    case 'photos':
      title = `${index + 1} of ${PHOTOS.length}`;
      body = (
        <div className="photo">
          <img src={PHOTOS[index].src} alt={PHOTOS[index].place} draggable={false} />
          <p>
            <span>{PHOTOS[index].place}</span>
            <span>{PHOTOS[index].date}</span>
          </p>
        </div>
      );
      break;
    case 'writing':
      title = 'Writing';
      body = <List items={ESSAYS.map((e) => ({ title: e.title, detail: e.where, arrow: true }))} index={index} onPick={onPick} />;
      break;
    case 'reading':
      title = 'Reading';
      body = (
        <Flow
          covers={BOOKS.map((b) => ({
            key: b.title,
            label: b.title,
            node: <img className="book" src={b.src} alt="" draggable={false} />,
          }))}
          index={index}
          onPick={onPick}
          title={BOOKS[index].title}
          detail={BOOKS[index].author}
        />
      );
      break;
    case 'about':
      title = 'About';
      body = (
        <div className="about">
          <img src="/new/me.webp" alt="Aidan in a blue plaid shirt at night" draggable={false} />
          <ul>
            <li>20 y/o</li>
            <li>Dropped out of UCSD Data Science</li>
            <li>SoCal → SF → NYC</li>
            <li>Fell in love with marketing/growth</li>
            <li>Love camping and spending time with family</li>
            <li>
              Building <a href="https://maggie-two.vercel.app/?tennis" target="_blank" rel="noopener noreferrer">a game</a> with my gf
            </li>
          </ul>
        </div>
      );
      break;
    case 'links':
      title = 'Links';
      body = <List items={LINKS.map((l) => ({ title: l.title, arrow: true }))} index={index} onPick={onPick} />;
      break;
  }

  return (
    <>
      <StatusBar title={title} playing={song.isPlaying || preview.state === 'playing'} backTo={backTo} onBack={onBack} />
      <div className="view" key={id}>{body}</div>
    </>
  );
}
