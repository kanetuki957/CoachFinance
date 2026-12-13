import React from 'react';

/** Render-only celebration for a confirmed task reward. */
export const LevelUpEffect = ({ effect }) => {
  if (!effect?.statusChanges?.length) return null;
  return <div className="level-up-effect" role="status" aria-live="polite">
    <div className="level-up-effect__burst" aria-hidden="true" />
    <p>LEVEL UP!</p>
    <div className="level-up-effect__changes">
      {effect.statusChanges.map((change) => <strong key={change.key}>{change.label} Lv.{change.from} <span>→</span> Lv.{change.to}</strong>)}
    </div>
  </div>;
};
