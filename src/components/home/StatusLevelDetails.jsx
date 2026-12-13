import React, { useEffect, useState } from 'react';
import { getLevelProgress } from '../../domain/game/levelProgress';
import { StatusGrowthValue } from './StatusGrowthValue';

/** Display-only level summary derived from the persisted cumulative status. */
export const StatusLevelDetails = ({ statusKey, label, value, effect, levelEffect, compact = false }) => {
  const details = getLevelProgress(value);
  const isLeveling = levelEffect?.statusChanges?.some((change) => change.key === statusKey);
  const [showCompletedGauge, setShowCompletedGauge] = useState(false);
  useEffect(() => {
    if (!isLeveling) { setShowCompletedGauge(false); return undefined; }
    setShowCompletedGauge(true);
    const timer = window.setTimeout(() => setShowCompletedGauge(false), 650);
    return () => window.clearTimeout(timer);
  }, [isLeveling, levelEffect?.id, statusKey]);
  return <div className={`status-level-details ${compact ? 'status-level-details--compact' : ''} ${isLeveling ? 'status-level-details--leveling' : ''}`}>
    <div className="status-level-details__head">
      <span className="status-level-details__label">{label}</span>
      <strong className="status-level-details__level">Lv.{details.level}</strong>
    </div>
    <div className="status-level-details__value"><StatusGrowthValue statusKey={statusKey} value={details.value} effect={effect} /></div>
    <div className="status-level-details__track" role="progressbar" aria-label={`${label} 次のレベルまで`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(details.progress * 100)}>
      <i style={{ width: `${(showCompletedGauge ? 1 : details.progress) * 100}%` }} />
    </div>
    {!compact && <p className="status-level-details__next">次のLvまで {details.remaining.toLocaleString()}</p>}
  </div>;
};
