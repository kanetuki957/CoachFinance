export const LEVEL_INITIAL_INCREMENT = 100;
export const LEVEL_INCREMENT_STEP = 50;

const numericStatus = (value) => Math.max(0, Number(value) || 0);

/** Cumulative status required to have reached `level`. */
export const requiredStatusForLevel = (level) => {
  const safeLevel = Math.max(1, Math.floor(Number(level) || 1));
  const increments = safeLevel - 1;
  return increments * LEVEL_INITIAL_INCREMENT + (LEVEL_INCREMENT_STEP * increments * (increments - 1)) / 2;
};

export const requiredIncrementForLevel = (level) =>
  LEVEL_INITIAL_INCREMENT + LEVEL_INCREMENT_STEP * (Math.max(1, Math.floor(Number(level) || 1)) - 1);

export const getLevelForStatus = (status) => {
  const value = numericStatus(status);
  // Solve the arithmetic-series threshold using the shared balance values,
  // then correct at boundaries to avoid floating point rounding surprises.
  const quadratic = LEVEL_INCREMENT_STEP / 2;
  const linear = LEVEL_INITIAL_INCREMENT - quadratic;
  const increments = Math.floor((-linear + Math.sqrt(linear ** 2 + 4 * quadratic * value)) / (2 * quadratic));
  let level = Math.max(1, increments + 1);
  while (requiredStatusForLevel(level + 1) <= value) level += 1;
  while (level > 1 && requiredStatusForLevel(level) > value) level -= 1;
  return level;
};

export const getLevelProgress = (status) => {
  const value = numericStatus(status);
  const level = getLevelForStatus(value);
  const levelStart = requiredStatusForLevel(level);
  const nextLevelStart = requiredStatusForLevel(level + 1);
  const span = nextLevelStart - levelStart;
  return {
    level,
    value,
    levelStart,
    nextLevelStart,
    remaining: Math.max(0, nextLevelStart - value),
    progress: Math.min(1, Math.max(0, (value - levelStart) / span)),
  };
};

export const getLevelUp = (from, to) => {
  const before = getLevelForStatus(from);
  const after = getLevelForStatus(to);
  return after > before ? { from: before, to: after } : null;
};

export const getTotalStatus = (game = {}) => ['strength', 'knowledge', 'wealth']
  .reduce((total, key) => total + numericStatus(game[key]), 0);
