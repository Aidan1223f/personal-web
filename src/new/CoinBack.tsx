import { useEffect, useRef, useState } from 'react';
import type { MotionValue } from 'framer-motion';
import { EMAIL } from './content';
import { strike } from './metal';
import { settled } from './warm';

const WIDTH = 984;
const HEIGHT = 1662;
const RAD = Math.PI / 180;

/** Halfway between the page color and white, so the metal only hints at it. */
function tintFrom(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((c) => 0.5 + c / 510) as [number, number, number];
}

/** The back of the player: one piece of struck metal, lit live so it glints as it turns. */
export function CoinBack({ rotateX, rotateY, page }: { rotateX: MotionValue<number>; rotateY: MotionValue<number>; page: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [lit, setLit] = useState(false);
  const color = useRef(page);
  const repaint = useRef<() => void>(() => {});

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let stop = () => {};
    let live = true;
    const relief = new Image();
    // The front shows first, so the big relief map waits its turn. The still picture covers until then.
    settled().then(() => {
      if (!live) return;
      relief.src = '/new/coin-relief.webp';
      return relief.decode();
    }).then(() => {
      const paint = live && strike(el, relief);
      if (!paint) return;
      const draw = () => {
        // Nothing to light while the front is showing.
        if (Math.cos(rotateY.get() * RAD) > 0.1) return;
        paint(rotateX.get() * RAD, (rotateY.get() - 180) * RAD, tintFrom(color.current));
      };
      repaint.current = draw;
      draw();
      setLit(true);
      const offX = rotateX.on('change', draw);
      const offY = rotateY.on('change', draw);
      stop = () => {
        offX();
        offY();
      };
    }, () => {
      // Couldn't load the relief: the still picture stays up.
    });
    const lost = () => setLit(false);
    el.addEventListener('webglcontextlost', lost);
    return () => {
      live = false;
      stop();
      el.removeEventListener('webglcontextlost', lost);
    };
  }, [rotateX, rotateY]);

  useEffect(() => {
    color.current = page;
    repaint.current();
  }, [page]);

  return (
    <>
      <img
        className="coin"
        src="/new/coin-still.webp"
        alt="Struck metal back, in raised lettering: Building Cool Sh*t with Friends."
        draggable={false}
        fetchPriority="low"
      />
      <canvas ref={canvas} className="coin" width={WIDTH} height={HEIGHT} aria-hidden="true" style={{ opacity: lit ? 1 : 0 }} />
      <a className="coin__email" href={`mailto:${EMAIL}`} aria-label={`Email ${EMAIL}`} />
    </>
  );
}
