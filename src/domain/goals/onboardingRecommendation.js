const IDEAL_GOAL_MAP = {
  '運動習慣をつけたい': 'exercise-10-minutes',
  '筋トレを続けたい': 'exercise-stretch',
  '毎日歩く習慣をつけたい': 'exercise-steps',
  '健康的な生活をしたい': 'exercise-10-minutes',
  '資格を取得したい': 'study-vocabulary',
  'プログラミングを勉強したい': 'study-programming',
  '毎日勉強する習慣をつけたい': 'study-30-minutes',
  '新しいスキルを身につけたい': 'study-new',
  '収入を増やしたい': 'study-new',
  '副業を始めたい': 'self-growth-small-challenges',
  '自分の力でお金を稼ぎたい': 'self-growth-small-challenges',
  'キャリアアップしたい': 'study-new',
  '朝早く起きられるようになりたい': 'life-morning',
  '部屋をきれいに保ちたい': 'life-cleaning',
  '規則正しい生活をしたい': 'life-morning',
  'SNSを見る時間を減らしたい': 'life-sns',
  '自分に自信を持ちたい': 'self-growth-daily-achievements',
  '行動力をつけたい': 'self-growth-small-challenges',
  '継続力をつけたい': 'self-growth-daily-achievements',
  '先延ばしをやめたい': 'self-growth-small-challenges',
};

const PROBLEM_GOAL_MAP = {
  '何をやっても続かない': ['exercise-10-minutes', 'study-pages', 'study-new', 'self-growth-daily-achievements'],
  'やる気が出ない': ['exercise-10-minutes', 'study-pages', 'study-new'],
  'つい先延ばししてしまう': ['self-growth-small-challenges', 'life-cleaning', 'study-pages'],
  '自分に自信がない': ['self-growth-daily-achievements', 'self-growth-self-praise', 'study-new'],
  '毎日だらだらしてしまう': ['life-morning', 'exercise-10-minutes', 'self-growth-daily-achievements'],
  '何から始めればいいか分からない': ['exercise-10-minutes', 'study-new', 'self-growth-small-challenges'],
  '目標がない': ['self-growth-interests', 'self-growth-values', 'self-growth-small-challenges'],
  '生活習慣を変えたい': ['life-morning', 'life-cleaning', 'life-water'],
  '勉強したいけど続かない': ['study-pages', 'study-new', 'study-30-minutes'],
  '運動したいけど続かない': ['exercise-10-minutes', 'exercise-stretch', 'exercise-steps'],
  'お金を稼ぎたいけど行動できない': ['self-growth-small-challenges', 'study-new'],
};

// Derived from the first-day preparation, expected time, and seven-day load.
const EASE_SCORES = {
  'exercise-10-minutes': 15, 'study-pages': 14, 'study-new': 14,
  'life-cleaning': 13, 'life-morning': 12, 'self-growth-daily-achievements': 12,
  'self-growth-small-challenges': 11, 'exercise-steps': 10, 'study-30-minutes': 9,
  'exercise-stretch': 8, 'life-water': 8, 'life-sns': 8, 'study-programming': 7,
  'study-vocabulary': 6, 'exercise-run': 5, 'exercise-training': 5,
};

const unique = (items) => [...new Set((items ?? []).filter(Boolean))];

export const getOnboardingRecommendation = ({ currentProblems = [], idealGoals = [], categories = [] }) => {
  const goals = categories.flatMap((category) => category.goals.map((goal) => ({ category, goal })));
  const selectedIdeals = unique(idealGoals);
  const selectedProblems = unique(currentProblems);
  if (!goals.length || (!selectedIdeals.length && !selectedProblems.length)) return null;

  const ranked = goals.map(({ category, goal }, order) => {
    const idealMatches = selectedIdeals.filter((item) => IDEAL_GOAL_MAP[item] === goal.id);
    const problemMatches = selectedProblems.filter((item) => PROBLEM_GOAL_MAP[item]?.includes(goal.id));
    const idealScore = Math.min(60, idealMatches.length ? 45 + (idealMatches.length - 1) * 15 : 0);
    const problemScore = Math.min(25, problemMatches.length ? 15 + (problemMatches.length - 1) * 5 : 0);
    // Ease never creates a recommendation by itself; it only breaks relevance ties.
    const easeScore = idealScore || problemScore ? (EASE_SCORES[goal.id] ?? 6) : 0;
    return { category, goal, order, idealMatches, problemMatches, idealScore, problemScore, easeScore, totalScore: idealScore + problemScore + easeScore };
  }).filter((item) => item.idealScore || item.problemScore)
    .sort((a, b) => b.totalScore - a.totalScore || b.idealScore - a.idealScore || b.easeScore - a.easeScore || a.order - b.order);

  const recommendation = ranked[0] ?? null;
  if (!recommendation) return null;
  const reasons = [];
  if (recommendation.idealMatches.length) reasons.push(`「${recommendation.idealMatches.join('・')}」に直接つながる目標です。`);
  if (recommendation.problemMatches.length) reasons.push(`「${recommendation.problemMatches.join('・')}」にも取り組みやすい内容です。`);
  if (recommendation.easeScore >= 12) reasons.push('初日の準備と継続の負担が比較的小さいためです。');
  return { ...recommendation, reasons, alternatives: ranked.slice(1, 4) };
};

