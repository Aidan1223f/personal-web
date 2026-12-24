import type { CSSProperties, ReactNode } from 'react';
import { motion, useReducedMotion, useTransform } from 'framer-motion';
import type { MotionValue } from 'framer-motion';
import { ALBUMS, BOOKS, PHOTOS } from './content';
import type { Entry } from './usePlayer';
import type { Song } from './useSong';

/** A box with real sides: a CD case, a book, or a photo print. */
function Slab({ kind, tall, spine, front, behind }: { kind: 'case' | 'book' | 'print'; tall?: boolean; spine?: string; front: ReactNode; behind?: ReactNode }) {
  return (
    <div className={`slab slab--${kind}${tall ? ' slab--tall' : ''}`} style={spine ? ({ '--spine': spine } as CSSProperties) : undefined}>
      <div className="slab__shadow" />
      {behind}
      <div className="slab__side" />
      <div className="slab__left" />
      <div className="slab__top" />
      <div className="slab__bottom" />
      <div className="slab__front">{front}</div>
    </div>
  );
}

function pick(entry: Entry, song: Song, spinning: boolean): ReactNode {
  switch (entry.id) {
    case 'work':
      return <img className="logo3d" src={ALBUMS[entry.index].art} alt="" />;
    case 'album':
      return <img className="logo3d" src={ALBUMS[entry.album ?? 0].art} alt="" />;
    case 'photos': {
      const photo = PHOTOS[entry.index];
      return <Slab kind="print" front={<><img src={photo.src} alt="" /><p>{photo.place.toLowerCase()}</p></>} />;
    }
    case 'about':
      return <Slab kind="print" tall front={<><img src="/new/me.webp" alt="" /><p>hi, it’s me</p></>} />;
    case 'reading': {
      const book = BOOKS[entry.index];
      return <Slab kind="book" spine={book.spine} front={<img src={book.src} alt="" />} />;
    }
    default:
      return (
        <Slab
          kind="case"
          front={<>{song.albumArt && <img src={song.albumArt} alt="" />}<div className="case__lid" /></>}
          behind={
            <>
              <div className="slab__shadow slab__shadow--near" />
              <div className={spinning ? 'disc disc--spinning' : 'disc'}>
                {[4, 3, 2, 1].map((n) => <div key={n} className="disc__edge" style={{ '--n': n } as CSSProperties} />)}
                <div className="disc__face">
                  <div className="disc__print"><i /></div>
                </div>
              </div>
            </>
          }
        />
      );
  }
}

/** The object beside the player. It repeats what's on screen, so it's hidden from screen readers. */
export function Companion({
  entry,
  song,
  spinning,
  leanX,
  leanY,
}: {
  entry: Entry;
  song: Song;
  spinning: boolean;
  leanX: MotionValue<number>;
  leanY: MotionValue<number>;
}) {
  const reduceMotion = useReducedMotion();
  const rotateY = useTransform(() => -24 + leanY.get() * 1.8);
  const rotateX = useTransform(() => 9 + leanX.get() * 1.8);
  return (
    <div className="companion" aria-hidden="true">
      <motion.div
        initial={reduceMotion ? false : { y: 50, scale: 0.86 }}
        animate={{ y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 170, damping: 17 }}
        className="companion__float"
        style={{ rotateX, rotateY }}
      >
        {pick(entry, song, spinning)}
      </motion.div>
    </div>
  );
}
