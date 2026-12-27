import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

// Future tiers can add a preset without changing reward persistence or callers.
export const COIN_REWARD_PRESETS = { normal: { coinCount: 12, duration: 1300, particleCount: 18 } };
const between = (min, max) => min + Math.random() * (max - min);
const trace = (enabled, stage, detail) => {
  if (enabled) console.debug(`[coin-reward] ${stage}`, detail);
};

const usePrefersReducedMotion = () => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!query) return undefined;
    const update = () => setPrefersReducedMotion(query.matches);
    update();
    query.addEventListener?.('change', update);
    return () => query.removeEventListener?.('change', update);
  }, []);
  return prefersReducedMotion;
};

const createCoins = (count, source, target) => Array.from({ length: count }, (_, index) => {
  const angle = (Math.PI * 2 * index) / count + between(-.28, .28);
  const radius = between(42, 92);
  const targetX = target.x - source.x;
  const targetY = target.y - source.y;
  return {
    id: `${index}-${Math.random().toString(36).slice(2)}`,
    burstX: Math.cos(angle) * radius, burstY: Math.sin(angle) * radius,
    midX: targetX * between(.42, .62) - targetY * .13 + between(-70, 70),
    midY: targetY * between(.42, .62) + targetX * .13 - 36,
    targetX, targetY, size: between(18, 29), rotation: between(-150, 150), delay: 385 + index * between(14, 26),
  };
});

/** Visual-only. The caller commits the reward before supplying `event`. */
export const CoinRewardAnimation = ({ event, onDisplayMoney, onFinish, debugEnabled = false }) => {
  const prefersReducedMotion = usePrefersReducedMotion();
  const normalPreset = COIN_REWARD_PRESETS[event?.tier ?? 'normal'] ?? COIN_REWARD_PRESETS.normal;
  const preset = prefersReducedMotion ? { ...normalPreset, coinCount: 1, particleCount: 0, duration: 250 } : normalPreset;
  const coins = useMemo(() => event ? createCoins(preset.coinCount, event.source, event.target) : [], [event, preset.coinCount]);
  useEffect(() => {
    if (!event) return undefined;
    let frame = 0;
    const start = performance.now() + (prefersReducedMotion ? 0 : 930);
    const update = (now) => {
      const progress = Math.min(Math.max((now - start) / (prefersReducedMotion ? 150 : 330), 0), 1);
      onDisplayMoney(Math.round(event.fromMoney + (event.toMoney - event.fromMoney) * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = requestAnimationFrame(update);
    };
    trace(debugEnabled, 'animation started', { id: event.id, from: event.source, to: event.target, coins: coins.length });
    onDisplayMoney(event.fromMoney);
    frame = requestAnimationFrame(update);
    const timeout = window.setTimeout(() => {
      trace(debugEnabled, 'animation finished', { id: event.id });
      onDisplayMoney(event.toMoney);
      onFinish(event.id);
    }, preset.duration);
    return () => {
      trace(debugEnabled, 'animation cleanup', { id: event.id });
      cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [coins.length, event, onDisplayMoney, onFinish, prefersReducedMotion, preset.duration, debugEnabled]);
  if (!event || typeof document === 'undefined') return null;
  trace(debugEnabled, 'portal rendered', { id: event.id, coins: coins.length });
  const particles = Array.from({ length: preset.particleCount }, (_, id) => ({ id, x: event.source.x + between(-55, 55), y: event.source.y + between(-55, 55), delay: between(120, 500) }));
  return createPortal(<div className="coin-reward-layer" data-coin-reward-layer={event.id} aria-hidden="true">
    <div className="coin-reward-source-glow" style={{ left: event.source.x, top: event.source.y }} />
    {particles.map((particle) => <i key={particle.id} className="coin-reward-particle" style={{ left: particle.x, top: particle.y, animationDelay: `${particle.delay}ms` }} />)}
    {coins.map((coin) => <span key={coin.id} className={`coin-reward-coin ${prefersReducedMotion ? 'coin-reward-coin--reduced' : ''}`} style={{ left: event.source.x, top: event.source.y, width: coin.size, height: coin.size, '--burst-x': `${coin.burstX}px`, '--burst-y': `${coin.burstY}px`, '--mid-x': `${coin.midX}px`, '--mid-y': `${coin.midY}px`, '--target-x': `${coin.targetX}px`, '--target-y': `${coin.targetY}px`, '--coin-rotation': `${coin.rotation}deg`, animationDelay: `${prefersReducedMotion ? 0 : coin.delay}ms` }}>C</span>)}
    <div className="coin-reward-target-glow" style={{ left: event.target.x, top: event.target.y }} />
  </div>, document.body);
};

export const centerOf = (element, fallback = null) => {
  const rect = element?.getBoundingClientRect?.();
  return rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : fallback;
};
