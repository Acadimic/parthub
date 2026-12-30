import { cn } from '@repo/ui/lib';
import { useEffect, useRef } from 'react';

const PIECES = 48;
const COLOURS = ['bg-primary', 'bg-success', 'bg-warning'];

/**
 * A short burst of paper over the finish screen, once, and not at all for a learner who has asked
 * for reduced motion. Decoration only: nothing here can be focused or read aloud.
 */
export const Confetti = () => {
  const layer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const pieces = Array.from(layer.current?.children ?? []);
    const animations = pieces.map((piece) => {
      const drift = (Math.random() - 0.5) * 240;
      const spin = (Math.random() - 0.5) * 1080;
      return piece.animate(
        [
          { transform: 'translate3d(0, -10vh, 0) rotate(0deg)', opacity: 1 },
          { transform: `translate3d(${drift}px, 105vh, 0) rotate(${spin}deg)`, opacity: 0.9 },
        ],
        {
          duration: 1800 + Math.random() * 1400,
          delay: Math.random() * 500,
          easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)',
          fill: 'forwards',
        },
      );
    });
    return () => animations.forEach((animation) => animation.cancel());
  }, []);

  return (
    <div ref={layer} aria-hidden className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {Array.from({ length: PIECES }, (_unused, index) => (
        <span
          key={index}
          className={cn('absolute top-0 h-3 w-2', COLOURS[index % COLOURS.length])}
          // Parked above the screen inline: a utility class is !important here and would beat the animation.
          style={{ left: `${((index * 37) % 100) + 0.5}%`, transform: 'translate3d(0, -10vh, 0)' }}
        />
      ))}
    </div>
  );
};
