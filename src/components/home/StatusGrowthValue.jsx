import React, { useEffect, useState } from 'react';

const PARTICLES = Array.from({ length: 10 }, (_, index) => ({
  id: index,
  angle: `${index * 36}deg`,
  distance: `${28 + (index % 3) * 10}px`,
  delay: `${index * 18}ms`,
}));

/** A display-only status value. It never writes to game state. */
export const StatusGrowthValue = ({ statusKey, value, effect, className = '' }) => {
  const change = effect?.changes?.find((item) => item.key === statusKey);
  const [displayValue, setDisplayValue] = useState(value ?? 0);
  const [reducedMotion, setReducedMotion] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return undefined;
    const update = () => setReducedMotion(query.matches);
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (!change) { setDisplayValue(value ?? 0); return undefined; }
    if (reducedMotion) { setDisplayValue(change.to); return undefined; }
    let frame;
    const start = performance.now() + 280;
    const duration = 520;
    const tick = (now) => {
      const progress = Math.max(0, Math.min((now - start) / duration, 1));
      setDisplayValue(Math.round(change.from + (change.to - change.from) * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [change?.amount, change?.from, change?.to, effect?.id, reducedMotion, value]);

  if (!change) return <span className={className}>{value ?? 0}</span>;

  return <span className={`status-growth ${reducedMotion ? 'status-growth--reduced' : ''} ${className}`} style={{ '--status-fx-color': change.color }} aria-label={`${change.to}、${change.amount}上昇`}>
    {!reducedMotion && <span className="status-growth__energy" aria-hidden="true" />}
    {!reducedMotion && <span className="status-growth__shockwave status-growth__shockwave--one" aria-hidden="true" />}
    {!reducedMotion && <span className="status-growth__shockwave status-growth__shockwave--two" aria-hidden="true" />}
    {!reducedMotion && PARTICLES.map((particle) => <i key={particle.id} className="status-growth__particle" style={{ '--particle-angle': particle.angle, '--particle-distance': particle.distance, '--particle-delay': particle.delay }} aria-hidden="true" />)}
    <strong className="status-growth__number">{displayValue}</strong>
    <b className="status-growth__delta">+{change.amount}</b>
  </span>;
};
