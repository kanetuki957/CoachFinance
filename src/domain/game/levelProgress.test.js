import test from 'node:test';
import assert from 'node:assert/strict';
import { getLevelForStatus, getLevelProgress, requiredIncrementForLevel, requiredStatusForLevel } from './levelProgress.js';

test('levels are calculated from cumulative status at all specified boundaries', () => {
  [[0, 1], [99, 1], [100, 2], [249, 2], [250, 3], [449, 3], [450, 4], [2700, 10]].forEach(([status, level]) => {
    assert.equal(getLevelForStatus(status), level);
  });
});

test('level thresholds continue beyond the displayed table', () => {
  assert.equal(requiredStatusForLevel(12), 3850);
  assert.equal(requiredIncrementForLevel(12), 650);
  assert.equal(requiredStatusForLevel(13), 4500);
});

test('progress is measured only within the current level interval', () => {
  const progress = getLevelProgress(130);
  assert.deepEqual(progress, { level: 2, value: 130, levelStart: 100, nextLevelStart: 250, remaining: 120, progress: .2 });
});
