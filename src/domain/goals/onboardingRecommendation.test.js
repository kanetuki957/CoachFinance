import test from 'node:test';
import assert from 'node:assert/strict';
import { getOnboardingRecommendation } from './onboardingRecommendation.js';

const categories = [{ id: 'exercise', goals: [{ id: 'exercise-10-minutes' }, { id: 'exercise-stretch' }] }, { id: 'study', goals: [{ id: 'study-pages' }, { id: 'study-new' }] }, { id: 'mental', goals: [{ id: 'self-growth-daily-achievements' }, { id: 'self-growth-small-challenges' }] }];

test('onboarding recommendation prioritizes a direct ideal-goal match', () => {
  const result = getOnboardingRecommendation({ idealGoals: ['筋トレを続けたい'], currentProblems: ['やる気が出ない'], categories });
  assert.equal(result.goal.id, 'exercise-stretch');
  assert.equal(result.idealScore, 45);
});

test('onboarding recommendation is independent of answer order and has no empty-answer fallback', () => {
  const first = getOnboardingRecommendation({ idealGoals: ['継続力をつけたい', '行動力をつけたい'], currentProblems: ['何をやっても続かない', 'つい先延ばししてしまう'], categories });
  const second = getOnboardingRecommendation({ idealGoals: ['行動力をつけたい', '継続力をつけたい'], currentProblems: ['つい先延ばししてしまう', '何をやっても続かない'], categories });
  assert.equal(first.goal.id, second.goal.id);
  assert.equal(getOnboardingRecommendation({ categories }), null);
});

test('onboarding recommendation caps repeated relevance at 60, 25, and 15 points', () => {
  const result = getOnboardingRecommendation({
    idealGoals: ['運動習慣をつけたい', '健康的な生活をしたい'],
    currentProblems: ['何をやっても続かない', 'やる気が出ない', '運動したいけど続かない'],
    categories,
  });
  assert.equal(result.goal.id, 'exercise-10-minutes');
  assert.equal(result.idealScore, 60);
  assert.equal(result.problemScore, 25);
  assert.equal(result.easeScore, 15);
  assert.equal(result.totalScore, 100);
});
