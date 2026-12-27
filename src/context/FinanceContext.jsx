import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { isDebugBuild } from '../notifications/debugBuild';
import { completeTaskInGoal, normalizeTaskPlan } from '../domain/tasks/taskPlan';
import { applyTaskCompletionReward, normalizeGameState } from '../domain/game/gameProgress';
import { placeFurniture, purchaseFurniture, removeFurniture, updateFurniturePlacement, updateFurniturePosition } from '../domain/furniture/furnitureInventory';
import { purchaseProduct } from '../domain/shop/productInventory';
import { CHALLENGE_TEMPLATES, assertValidChallengeTemplates, findChallengeTemplate } from '../domain/challenges/challengeCatalog';
import { cancelChallenge as cancelStoredChallenge, normalizeChallenges, startChallenge as startStoredChallenge } from '../domain/challenges/challengeManagement';
import { normalizeChallengeCompletions, recordChallengeActivity as recordStoredChallengeActivity } from '../domain/challenges/challengeProgress';
import { applyChallengeActivityReward, claimChallengeCompletionReward, completeAndClaimChallengeReward, normalizeChallengeRewardClaims, reconcileChallengeRewardClaims } from '../domain/challenges/challengeRewards';

const GoalContext = createContext(null);
const STORAGE_KEY = 'coach_goal_data_v1';

const getLocalDateKey = () => {
  const today = new Date();
  const offset = today.getTimezoneOffset() * 60 * 1000;
  return new Date(today.getTime() - offset).toISOString().slice(0, 10);
};
// 目標のタスクプランを作成する関数

//筋トレ/////////////////////////////////////////////////////////////////////////////////////////

//毎日10分だけ運動する
const EXERCISE_TEN_MINUTES_PLAN = [
  {
    title: '準備',
    tasks: ['運動する時間を決める', '運動する場所を決める', '10分間ウォーキングする'],
  },
  {
    title: 'スタート',
    tasks: ['10分間ウォーキングする', '運動したことを記録する'],
  },
  {
    title: '少し負荷を上げる',
    tasks: ['5分間ウォーキングする', '5分間スクワット・腕立てなどをする'],
  },
  {
    title: '継続',
    tasks: ['10分間好きな運動をする', '運動中はスマホを触らない'],
  },
  {
    title: '挑戦',
    tasks: ['10分間運動する', '昨日より少しだけ負荷を上げる'],
  },
  {
    title: '自分で選ぶ',
    tasks: ['自分で運動メニューを決める', '10分間運動する'],
  },
  {
    title: '達成',
    tasks: ['10分間運動する', '1週間の運動日数を確認する', '7日間の運動習慣達成！'],
  },
];

const createPlan = (tasksByDay) => tasksByDay.map((tasks, index) => ({
  title: `Day ${index + 1}`,
  tasks,
}));

//1週間だけ筋トレする
const EXERCISE_DEFAULT_PLAN = createPlan([
  ['筋トレする時間を決める', '運動できる服に着替える'],
  ['1分間ストレッチする', 'スクワットを5回する'],
  ['スクワットを10回する', '腕立て伏せを5回する'],
  ['3分間筋トレする', '昨日と同じ種目を1セット行う'],
  ['5分間筋トレする', '昨日より1回多く挑戦する'],
  ['好きな筋トレを2種目選ぶ', 'それぞれ10回ずつやってみる'],
  ['5分間筋トレする', '1週間の筋トレを振り返る', '「1週間続けた！」を記録する', '7日間の運動習慣達成！'],
]);

//1週間で腕立て伏せを合計100回する
const PUSH_UP_100_DEFAULT_PLAN = createPlan([
  ['腕立て伏せをする時間を決める', '無理のない回数を確認する'],
  ['腕立て伏せを10回する', 'フォームを意識する'],
  ['腕立て伏せを15回する', '昨日より5回多く挑戦する'],
  ['腕立て伏せを15回する', '無理せず自分のペースで行う'],
  ['腕立て伏せを20回する', '10回ずつに分けて挑戦する'],
  ['残りの回数を確認する', '自分で回数やセット数を決めて挑戦する'],
  ['残りの腕立て伏せに挑戦する', '合計100回を達成する', '1週間の頑張りを振り返る', '腕立て伏せ100回達成！'],
]);


//毎日5,000歩以上歩く
const DAILY_5000_STEPS_DEFAULT_PLAN = createPlan([
  ['歩く時間を決める', '歩数を確認できるようにする'],
  ['1,000歩以上歩く', '歩いた歩数を確認する'],
  ['2,000歩以上歩く', 'いつもより少し多く歩く'],
  ['3,000歩以上歩く', 'エレベーターの代わりに階段を使う'],
  ['4,000歩以上歩く', '10分間いつもより多く歩く'],
  ['5,000歩を目指して歩く', '歩く場所や時間を自分で決める'],
  ['5,000歩以上歩く', '1週間の歩数を振り返る', '毎日歩いたことを記録する', '7日間の5,000歩達成！'],
]);

//1週間で腹筋を合計100回する
const ABS_100_DEFAULT_PLAN = createPlan([
  ['腹筋をする時間を決める', '無理のない回数を確認する'],
  ['腹筋を10回する', 'フォームを意識する'],
  ['腹筋を15回する', '昨日より5回多く挑戦する'],
  ['腹筋を15回する', '無理せず自分のペースで行う'],
  ['腹筋を20回する', '10回ずつに分けて挑戦する'],
  ['残りの回数を確認する', '自分で回数やセット数を決めて挑戦する'],
  ['残りの腹筋に挑戦する', '合計100回を達成する', '1週間の頑張りを振り返る', '腹筋100回達成！'],
]);

//勉強//////////////////////////////////////////////////////////////////////////////////////
// 毎日30分勉強して、1週間で3時間以上勉強する
const STUDY_30_MINUTES_WEEKLY_PLAN = createPlan([
  ['勉強する時間を決める', '勉強する場所を決める'],
  ['10分間勉強する', '勉強した時間を記録する'],
  ['20分間勉強する', 'スマホを遠ざけて集中する'],
  ['30分間勉強する', '昨日と同じ時間に勉強する'],
  ['30分間勉強する', '分からない部分を1つ調べる'],
  ['30分以上勉強する', '自分で勉強する内容を決める'],
  ['30分以上勉強する', '1週間の勉強時間を振り返る', '合計3時間以上達成！'],
]);


// 参考書を10ページ進める
const STUDY_BOOK_10_PAGES_PLAN = createPlan([
  ['参考書を読む時間を決める', '進める10ページを確認する'],
  ['1ページ読む', '分からない部分に印をつける'],
  ['2ページ読む', '重要な部分を1つ確認する'],
  ['2ページ読む', '昨日読んだ内容を振り返る'],
  ['2ページ読む', '分からない部分を1つ調べる'],
  ['残りのページ数を確認する', '自分のペースで読み進める'],
  ['残りのページを読み終える', '10ページ達成！', '読んだ内容を振り返る'],
]);


// プログラミングを毎日30分、1週間続ける
const PROGRAMMING_30_MINUTES_WEEKLY_PLAN = createPlan([
  ['プログラミングをする時間を決める', '開発環境を準備する'],
  ['10分間プログラミングする', 'コードを1つ書いて動かす'],
  ['20分間プログラミングする', '分からないコードを1つ調べる'],
  ['30分間プログラミングする', '昨日のコードを見直す'],
  ['30分間プログラミングする', '新しいコードを1つ試す'],
  ['30分以上プログラミングする', '自分で作るものを1つ決める'],
  ['30分間プログラミングする', '1週間の学習を振り返る', '7日間継続達成！'],
]);


// 資格の問題を50問解く
const CERTIFICATION_50_QUESTIONS_PLAN = createPlan([
  ['問題を解く時間を決める', '50問の進め方を決める'],
  ['5問解く', '間違えた問題を確認する'],
  ['7問解く', '分からなかった問題を1つ復習する'],
  ['8問解く', '昨日の間違いをもう一度解く'],
  ['10問解く', '間違えた理由を確認する'],
  ['残りの問題数を確認する', '自分で解く問題数を決める'],
  ['残りの問題を解く', '50問達成！', '間違えた問題を振り返る'],
]);


// 新しい知識を1つ身につける
const NEW_KNOWLEDGE_1_PLAN = createPlan([
  ['学びたいことを1つ決める', '調べる時間を決める'],
  ['気になることを10分調べる', '新しく知ったことを1つ記録する'],
  ['興味のある内容を1つ深掘りする', '分からない言葉を1つ調べる'],
  ['学んだことを自分の言葉で説明する', '昨日の内容を振り返る'],
  ['新しい情報を1つ探す', '学んだことを1つ記録する'],
  ['自分が知りたいことを選ぶ', '新しい知識を1つ調べる'],
  ['1週間で学んだことを振り返る', '新しい知識を1つ身につけた！'],
]);

//生活・習慣//////////////////////////////////////////////////////////////////////////////////////
// 毎朝決めた時間に起きる
const WAKE_UP_FIXED_TIME_PLAN = createPlan([
  ['起きる時間を決める', '目覚ましをセットする'],
  ['決めた時間に起きる', '起きたらカーテンを開ける'],
  ['決めた時間に起きる', '起きたら水を1杯飲む'],
  ['決めた時間に起きる', '起きた時間を記録する'],
  ['決めた時間に起きる', '目覚ましを止めてすぐ起きる'],
  ['自分に合った起床方法を選ぶ', '決めた時間に起きる'],
  ['決めた時間に起きる', '1週間の起床時間を振り返る', '7日間の起床習慣達成！'],
]);


// 寝る前に5分だけ部屋を片付ける
const BEDTIME_CLEANING_5_MINUTES_PLAN = createPlan([
  ['片付ける時間を決める', '片付ける場所を1つ決める'],
  ['1分間だけ片付ける', '床や机の上を1つ片付ける'],
  ['3分間片付ける', '不要なものを1つ元の場所に戻す'],
  ['5分間片付ける', '昨日と違う場所を1つ片付ける'],
  ['5分間片付ける', '目につく場所を優先して片付ける'],
  ['片付ける場所を自分で選ぶ', '5分間集中して片付ける'],
  ['5分間片付ける', '1週間の部屋の変化を振り返る', '7日間の片付け習慣達成！'],
]);


// 1日1回、感謝したことを記録する
const DAILY_GRATITUDE_RECORD_PLAN = createPlan([
  ['感謝したことを記録する時間を決める', '記録する場所を決める'],
  ['感謝したことを1つ書く', '誰に・何に感謝したか記録する'],
  ['感謝したことを1つ書く', 'その理由も一言書く'],
  ['感謝したことを1つ書く', '昨日とは違うことを探す'],
  ['感謝したことを1つ書く', '小さな出来事にも目を向ける'],
  ['感謝したことを自分で1つ選んで記録する', '過去の記録を1つ読み返す'],
  ['感謝したことを1つ書く', '1週間の記録を振り返る', '7日間の感謝習慣達成！'],
]);


// 水を1日1.5リットル飲む
const DAILY_WATER_1_5L_PLAN = createPlan([
  ['水を飲む時間を決める', '飲んだ量を記録できるようにする'],
  ['500ml以上の水を飲む', '飲んだ量を記録する'],
  ['800ml以上の水を飲む', 'こまめに水分をとる'],
  ['1リットル以上の水を飲む', '食事の前後に水を飲む'],
  ['1.2リットル以上の水を飲む', '水を持ち歩く'],
  ['1.5リットルを目指して飲む', '自分に合った飲むタイミングを決める'],
  ['1.5リットルの水を飲む', '1週間の水分摂取を振り返る', '7日間の水分習慣達成！'],
]);


// SNSを見ない時間を1時間つくる
const SNS_FREE_1_HOUR_PLAN = createPlan([
  ['SNSを見ない時間を決める', 'スマホの通知をオフにする'],
  ['15分間SNSを見ない', 'スマホを手の届かない場所に置く'],
  ['30分間SNSを見ない', 'SNSを開きたくなったら別の行動をする'],
  ['30分間SNSを見ない', 'SNSを見ない時間に別のことをする'],
  ['45分間SNSを見ない', 'スマホを確認する回数を減らす'],
  ['1時間SNSを見ない', '自分でSNSを見ない時間帯を決める'],
  ['1時間SNSを見ない', '1週間のSNS利用を振り返る', '1時間のSNSオフ達成！'],
]);

// 自己成長・メンタル////////////////////////////////////////////////////////////////////////////////
const SELF_GROWTH_STRENGTHS_PLAN = createPlan([
  ['過去に頑張った経験を1つ思い出す', 'その経験で発揮した長所を1つ書く'],
  ['人から褒められたことを思い出す', '長所を1つ追加する'],
  ['自分が得意なことを1つ考える', 'そこから長所を1つ見つける'],
  ['過去に困難を乗り越えた経験を振り返る', 'その経験から長所を1つ見つける'],
  ['普段自然にできていることを考える', '長所を1つ追加して合計5つにする'],
  ['見つけた5つの長所を読み返す', 'それぞれに具体的な経験を1つ結びつける'],
  ['5つの長所を整理する', '今後活かしたい長所を1つ選ぶ'],
]);
const SELF_GROWTH_DAILY_ACHIEVEMENTS_PLAN = createPlan([
  ['今日できたことを1つ書く', '小さな行動でも達成として認める'],
  ['今日できたことを1つ書く', '昨日の記録を読み返す'],
  ['今日できたことを1つ書く', 'その行動を起こせた理由を考える'],
  ['今日できたことを1つ書く', '普段当たり前にしている行動にも目を向ける'],
  ['今日できたことを1つ書く', 'できたときの気持ちを一言添える'],
  ['今日できたことを1つ書く', '過去5日間の記録を振り返る'],
  ['今日できたことを1つ書く', '7日間の記録を読み返す', '続けたい行動を1つ選ぶ'],
]);
const SELF_GROWTH_VALUES_PLAN = createPlan([
  ['最近うれしかった出来事を3つ書く', 'なぜうれしかったのか考える'],
  ['嫌だと感じた出来事を1つ振り返る', 'そのとき大切にしたかったことを書く'],
  ['尊敬する人物を1人選ぶ', '尊敬する理由を3つ書く'],
  ['自分が大切にしたいことを5つ書き出す', '特に重要なものを3つ選ぶ'],
  ['選んだ3つの価値観について理由を書く', '日常での具体例を1つずつ考える'],
  ['3つの価値観をもとに小さな行動を1つ決める', 'その行動を実践する'],
  ['3つの価値観を自分の言葉で整理する', '今後大切にしたい行動を1つ決める'],
]);
const SELF_GROWTH_INTERESTS_PLAN = createPlan([
  ['最近楽しかったことを思い出す', '好きなことを2つ書く'],
  ['子どもの頃に夢中になったことを考える', '好きなことを2つ追加する'],
  ['休日にやりたいことを考える', '好きなことを2つ追加する'],
  ['好きな場所・食べ物・体験を考える', '好きなことを2つ追加する'],
  ['興味はあるけれど試していないことを考える', '好きなことを2つ追加して合計10個にする'],
  ['10個の好きなことを読み返す', '共通する特徴を1つ探す'],
  ['特に好きなことを3つ選ぶ', 'そのうち1つを今後楽しむ方法を決める'],
]);
const SELF_GROWTH_EMOTIONS_PLAN = createPlan([
  ['今の気持ちを一言で書く', 'その気持ちになった出来事を1つ書く'],
  ['今日感じた気持ちを1つ書く', '気持ちの強さを1〜5で表す'],
  ['今日の気持ちを1つ書く', 'その気持ちのきっかけを考える'],
  ['今日の気持ちを1つ書く', '気持ちが変化した場面を振り返る'],
  ['今日の気持ちを1つ書く', 'その気持ちに対して自分が取った行動を記録する'],
  ['今日の気持ちを1つ書く', '過去5日間の感情記録を読み返す'],
  ['今日の気持ちを1つ書く', '7日間で気づいた感情の傾向を1つ整理する', '自分をいたわる方法を1つ考える'],
]);
const SELF_GROWTH_SMALL_CHALLENGES_PLAN = createPlan([
  ['今までやってみたかったことを3つ書く', '無理なくできる挑戦を3つ選ぶ'],
  ['1つ目の挑戦をする時間を決める', '必要な準備をする'],
  ['1つ目の挑戦を実行する', '挑戦した感想を一言書く'],
  ['2つ目の挑戦を実行する', '挑戦して気づいたことを1つ書く'],
  ['3つ目の挑戦を実行する', '挑戦した感想を一言書く'],
  ['3つの挑戦を振り返る', '一番印象に残った挑戦を選ぶ'],
  ['3つの挑戦を記録として整理する', '次に挑戦したいことを1つ決める'],
]);
const SELF_GROWTH_COPING_PLAN = createPlan([
  ['苦手だと感じることを3つ書く', '取り組みたいものを1つ選ぶ'],
  ['その苦手なことが起きる場面を考える', '困っている理由を1つ書く'],
  ['これまで試した対処法を振り返る', 'うまくいったことを1つ探す'],
  ['無理なく試せる対処法を3つ考える', '試す方法を1つ選ぶ'],
  ['選んだ対処法を小さく試す', '試した結果を記録する'],
  ['試した対処法を振り返る', '必要なら方法を1つ調整する'],
  ['自分に合いそうな対処法を1つまとめる', '次に困ったときの行動を決める'],
]);
const SELF_GROWTH_SELF_PRAISE_PLAN = createPlan([
  ['今日取り組んだことを1つ書く', 'その行動を認める言葉を1つ書く'],
  ['今日頑張ったことを1つ書く', '自分にねぎらいの言葉をかける'],
  ['今日工夫したことを1つ見つける', 'その工夫を肯定する言葉を書く'],
  ['今日できた小さなことを1つ書く', '結果だけでなく過程にも目を向ける'],
  ['今日挑戦したことを1つ振り返る', '結果にかかわらず行動したことを認める'],
  ['今日の自分にかけたい言葉を1つ書く', '過去5日間の記録を読み返す'],
  ['今日の自分を認める言葉を1つ書く', '7日間の記録を振り返る', '今後も使いたい言葉を1つ選ぶ'],
]);
const SELF_GROWTH_SUCCESSES_PLAN = createPlan([
  ['これまで達成したことを1つ思い出す', '成功した理由を一言書く'],
  ['学生時代や仕事でできたことを思い出す', '成功体験を1つ追加する'],
  ['小さな成功体験を1つ思い出す', 'そのときの行動を記録する'],
  ['努力してできるようになったことを1つ書く', 'どんな工夫をしたか振り返る'],
  ['誰かの役に立てた経験を1つ書く', '成功体験を合計5つにする'],
  ['5つの成功体験を読み返す', '共通する自分の行動を探す'],
  ['5つの成功体験を整理する', 'これから活かしたい経験を1つ選ぶ'],
]);
const SELF_GROWTH_IDEAL_SELF_PLAN = createPlan([
  ['1年後にどんな自分でいたいか考える', '理想の姿を3つ書く'],
  ['理想の生活を具体的に想像する', '大切にしたい習慣を2つ書く'],
  ['理想の自分が持っている強みを考える', '身につけたい強みを2つ書く'],
  ['理想と現在の自分を比較する', '最初に変えたいことを1つ選ぶ'],
  ['理想に近づくための小さな行動を3つ考える', '今すぐできる行動を1つ選ぶ'],
  ['選んだ小さな行動を実践する', '実践した感想を一言書く'],
  ['理想の自分を100文字程度でまとめる', '今後7日間で取り組む行動を1つ決める'],
]);

// ここで目標のタイトル名を変えれる
export const GOAL_CATEGORIES = [
  {
    id: 'exercise',
    statusType: 'strength',
    statusReward: 5,
    moneyReward: 100,
    icon: '🏋️',
    name: '筋トレ・運動',
    color: 'emerald',
    goals: [
      { id: 'exercise-10-minutes', title: '毎日10分だけ運動する', taskPlan: EXERCISE_TEN_MINUTES_PLAN },
      { id: 'exercise-stretch', title: '1週間だけ筋トレする', taskPlan: EXERCISE_DEFAULT_PLAN },
      { id: 'exercise-run', title: '1週間で腕立て伏せを合計100回する', taskPlan: PUSH_UP_100_DEFAULT_PLAN},
      { id: 'exercise-steps', title: '毎日5,000歩以上歩く', taskPlan: DAILY_5000_STEPS_DEFAULT_PLAN },
      { id: 'exercise-training', title: '1週間で腹筋を合計100回する', taskPlan: ABS_100_DEFAULT_PLAN },
    ],
  },
  {
    id: 'study',
    statusType: 'knowledge',
    statusReward: 5,
    moneyReward: 100,
    icon: '📚',
    name: '勉強・資格',
    color: 'sky',
    goals: [
      { id: 'study-30-minutes', title: '毎日30分勉強して、1週間で3時間以上勉強する', taskPlan: STUDY_30_MINUTES_WEEKLY_PLAN },
      { id: 'study-pages', title: '参考書を10ページ進める', taskPlan: STUDY_BOOK_10_PAGES_PLAN },
      { id: 'study-programming', title: 'プログラミングを毎日30分、1週間続ける', taskPlan: PROGRAMMING_30_MINUTES_WEEKLY_PLAN },
      { id: 'study-vocabulary', title: '資格の問題を50問解く', taskPlan: CERTIFICATION_50_QUESTIONS_PLAN },
      { id: 'study-new', title: '新しい知識を1つ身につける', taskPlan: NEW_KNOWLEDGE_1_PLAN },
    ],
  },
  {
    id: 'life',
    statusType: 'wealth',
    statusReward: 5,
    moneyReward: 100,
    icon: '🌱',
    name: '生活・習慣',
    color: 'amber',
    goals: [
      { id: 'life-morning', title: '毎朝決めた時間に起きる', taskPlan: WAKE_UP_FIXED_TIME_PLAN },
      { id: 'life-cleaning', title: '寝る前に5分だけ部屋を片付ける', taskPlan: BEDTIME_CLEANING_5_MINUTES_PLAN },
      { id: 'life-gratitude', title: '1日1回、感謝したことを記録する', taskPlan: DAILY_GRATITUDE_RECORD_PLAN },
      { id: 'life-water', title: '水を1日1.5リットル飲む', taskPlan: DAILY_WATER_1_5L_PLAN },
      { id: 'life-sns', title: 'SNSを見ない時間を1時間つくる', taskPlan: SNS_FREE_1_HOUR_PLAN },
    ],
  },
  {
    id: 'self-growth',
    statusType: 'knowledge',
    statusReward: 5,
    moneyReward: 100,
    icon: '🌟',
    name: '自己成長',
    color: 'violet',
    goals: [
      { id: 'self-growth-strengths', title: '自分の長所を5つ見つける', taskPlan: SELF_GROWTH_STRENGTHS_PLAN },
      { id: 'self-growth-values', title: '自分の大切な価値観を3つ見つける', taskPlan: SELF_GROWTH_VALUES_PLAN },
      { id: 'self-growth-interests', title: '1週間で自分の好きなことを10個見つける', taskPlan: SELF_GROWTH_INTERESTS_PLAN },
      { id: 'self-growth-small-challenges', title: '1週間で小さな挑戦を3つする', taskPlan: SELF_GROWTH_SMALL_CHALLENGES_PLAN },
      { id: 'self-growth-successes', title: '過去の成功体験を5つ振り返る', taskPlan: SELF_GROWTH_SUCCESSES_PLAN },
      { id: 'self-growth-ideal-self', title: '自分の理想の姿を言葉にする', taskPlan: SELF_GROWTH_IDEAL_SELF_PLAN },
    ],
  },
  {
    id: 'mental',
    statusType: 'knowledge',
    statusReward: 5,
    moneyReward: 100,
    icon: '💗',
    name: 'メンタル',
    color: 'rose',
    goals: [
      { id: 'self-growth-daily-achievements', title: '7日間、今日できたことを記録する', taskPlan: SELF_GROWTH_DAILY_ACHIEVEMENTS_PLAN },
      { id: 'self-growth-emotions', title: '7日間、自分の感情を振り返る', taskPlan: SELF_GROWTH_EMOTIONS_PLAN },
      { id: 'self-growth-coping', title: '自分の苦手なことへの対処法を考える', taskPlan: SELF_GROWTH_COPING_PLAN },
      { id: 'self-growth-self-praise', title: '1週間で自分を褒める習慣をつくる', taskPlan: SELF_GROWTH_SELF_PRAISE_PLAN },
    ],
  },
];

// Keep challenge templates aligned with the existing goal catalogue without
// coupling the domain modules to React state.
assertValidChallengeTemplates(CHALLENGE_TEMPLATES, GOAL_CATEGORIES);

// Older saved goals do not have taskPlan, so keep a small compatibility fallback.
const LEGACY_TASK_PLANS = {
  exercise: EXERCISE_DEFAULT_PLAN,
  life: WAKE_UP_FIXED_TIME_PLAN,
};

const MENTAL_GOAL_IDS = new Set([
  'self-growth-daily-achievements',
  'self-growth-emotions',
  'self-growth-coping',
  'self-growth-self-praise',
]);

const migrateLegacySelfGrowthGoal = (goal) => {
  if (!goal || goal.categoryId !== 'self-growth' || goal.categoryName !== '自己成長・メンタル') return goal;
  const category = GOAL_CATEGORIES.find((item) => item.id === (MENTAL_GOAL_IDS.has(goal.goalId) ? 'mental' : 'self-growth'));
  return {
    ...goal,
    categoryId: category.id,
    categoryName: category.name,
    icon: category.icon,
    color: category.color,
    statusType: goal.statusType ?? category.statusType,
    statusReward: goal.statusReward ?? category.statusReward,
    moneyReward: goal.moneyReward ?? category.moneyReward,
  };
};

export const getGoalTaskPlan = (goal) => {
  const rawPlan = goal?.taskPlan ?? LEGACY_TASK_PLANS[goal?.categoryId] ?? [];
  return normalizeTaskPlan(rawPlan);
};

export const FinanceProvider = ({ children }) => {
  const [debugEnabled, setDebugEnabled] = useState(false);
  const debugEnabledRef = useRef(false);
  useEffect(() => {
    let active = true;
    void isDebugBuild().then((enabled) => {
      if (active) { debugEnabledRef.current = enabled; setDebugEnabled(enabled); }
    }).catch(() => { if (active) { debugEnabledRef.current = false; setDebugEnabled(false); } });
    return () => { active = false; debugEnabledRef.current = false; };
  }, []);
  const [profile, setProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY))?.profile ?? null;
    } catch {
      return null;
    }
  });
  const [activeGoal, setActiveGoal] = useState(() => {
    try {
      return migrateLegacySelfGrowthGoal(JSON.parse(localStorage.getItem(STORAGE_KEY))?.activeGoal ?? null);
    } catch {
      return null;
    }
  });
  const [game, setGame] = useState(() => {
    try {
      return normalizeGameState(JSON.parse(localStorage.getItem(STORAGE_KEY))?.game);
    } catch {
      return normalizeGameState();
    }
  });
  const [challenges, setChallenges] = useState(() => {
    try {
      return normalizeChallenges(JSON.parse(localStorage.getItem(STORAGE_KEY))?.challenges);
    } catch {
      return [];
    }
  });
  const [challengeCompletions, setChallengeCompletions] = useState(() => {
    try {
      return normalizeChallengeCompletions(JSON.parse(localStorage.getItem(STORAGE_KEY))?.challengeCompletions);
    } catch {
      return [];
    }
  });
  const [challengeRewardClaims, setChallengeRewardClaims] = useState(() => {
    try {
      return normalizeChallengeRewardClaims(JSON.parse(localStorage.getItem(STORAGE_KEY))?.challengeRewardClaims);
    } catch {
      return [];
    }
  });
  const activeGoalRef = useRef(activeGoal);
  const gameRef = useRef(game);
  const challengesRef = useRef(challenges);
  const challengeCompletionsRef = useRef(challengeCompletions);
  const challengeRewardClaimsRef = useRef(challengeRewardClaims);

  useEffect(() => {
    activeGoalRef.current = activeGoal;
  }, [activeGoal]);

  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  useEffect(() => {
    challengesRef.current = challenges;
  }, [challenges]);

  useEffect(() => {
    challengeCompletionsRef.current = challengeCompletions;
  }, [challengeCompletions]);

  useEffect(() => {
    challengeRewardClaimsRef.current = challengeRewardClaims;
  }, [challengeRewardClaims]);

  useEffect(() => {
    const reconciled = reconcileChallengeRewardClaims(challengesRef.current, challengeRewardClaimsRef.current);
    if (JSON.stringify(reconciled) !== JSON.stringify(challengesRef.current)) {
      challengesRef.current = reconciled;
      setChallenges(reconciled);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ activeGoal, profile, game, challenges, challengeCompletions, challengeRewardClaims }));
  }, [activeGoal, profile, game, challenges, challengeCompletions, challengeRewardClaims]);

  // Expire challenges on app return and when the local calendar day changes.
  // This deliberately avoids a high-frequency polling timer.
  const refreshChallengeStatuses = (now = new Date()) => {
    const normalized = normalizeChallenges(challengesRef.current, now);
    if (JSON.stringify(normalized) !== JSON.stringify(challengesRef.current)) {
      challengesRef.current = normalized;
      setChallenges(normalized);
    }
    return normalized;
  };

  useEffect(() => {
    const refresh = () => refreshChallengeStatuses();
    const millisecondsUntilTomorrow = () => {
      const now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      return Math.max(1000, tomorrow.getTime() - now.getTime() + 50);
    };
    let timer;
    const scheduleMidnightRefresh = () => {
      timer = window.setTimeout(() => {
        refresh();
        scheduleMidnightRefresh();
      }, millisecondsUntilTomorrow());
    };
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    refresh();
    scheduleMidnightRefresh();
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const createSelectedGoal = (category, goal) => ({
      id: `${goal.id}-${Date.now()}`,
      goalId: goal.id,
      categoryId: category.id,
      categoryName: category.name,
      icon: category.icon,
      color: category.color,
      statusType: goal.statusType ?? category.statusType,
      statusReward: goal.statusReward ?? category.statusReward ?? 5,
      moneyReward: goal.moneyReward ?? category.moneyReward ?? 100,
      title: goal.title,
      taskPlan: normalizeTaskPlan(goal.taskPlan),
      startedOn: getLocalDateKey(),
      completedTasks: [],
    });

  const selectGoal = (category, goal) => {
    setActiveGoal(createSelectedGoal(category, goal));
  };

  const startOnboardingGoal = (profileData, category, goal) => {
    if (!profileData || !category?.id || !goal?.id || !category.goals?.some((item) => item.id === goal.id)) return false;
    const nextGoal = createSelectedGoal(category, goal);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ activeGoal: nextGoal, profile: profileData, game, challenges, challengeCompletions, challengeRewardClaims }));
      activeGoalRef.current = nextGoal;
      setProfile(profileData);
      setActiveGoal(nextGoal);
      return true;
    } catch {
      return false;
    }
  };

  // Returns a domain event, allowing a later game system to react to completion
  // without coupling stats, money, or room state to this provider.
  const completeTask = (taskId, note = '') => {
    const current = activeGoalRef.current;
    const result = completeTaskInGoal(current, getGoalTaskPlan(current), taskId, note);
    if (!result.event) return null;
    const category = GOAL_CATEGORIES.find((item) => item.id === result.goal.categoryId);
    const goalWithGameConfig = {
      ...result.goal,
      statusType: result.goal.statusType ?? category?.statusType,
      statusReward: result.goal.statusReward ?? category?.statusReward ?? 5,
      moneyReward: result.goal.moneyReward ?? category?.moneyReward ?? 100,
    };
    const gameBeforeReward = gameRef.current;
    const rewardResult = applyTaskCompletionReward(gameBeforeReward, goalWithGameConfig);
    const statusChanges = ['strength', 'knowledge', 'wealth'].flatMap((key) => {
      const from = Number(gameBeforeReward?.[key]) || 0;
      const to = Number(rewardResult.game?.[key]) || 0;
      return to > from ? [{ key, from, to, amount: to - from }] : [];
    });
    activeGoalRef.current = goalWithGameConfig;
    gameRef.current = rewardResult.game;
    setActiveGoal(goalWithGameConfig);
    setGame(rewardResult.game);
    // This is render-only metadata. The persisted game state remains the
    // rewardResult.game above, so consumers cannot accidentally apply it twice.
    return { ...result.event, reward: rewardResult.reward, statusChanges };
  };

  // ドメイン処理で作ったゲーム状態を正規化し、Ref と React state の両方へ反映する共通処理。
  const commitGame = (nextGame) => {
    const normalized = normalizeGameState(nextGame);
    gameRef.current = normalized;
    setGame(normalized);
  };

  // ショップから呼ばれる購入窓口。購入成功時だけ状態を保存対象へ反映する。
  const buyFurniture = (furnitureId) => {
    // ref を読むことで、連続クリック時も最新のゲーム状態を基準に購入を判定する。
    const purchase = purchaseFurniture(gameRef.current, furnitureId);
    // 失敗時は状態を変更せず、画面側が reason を使えるよう結果だけ返す。
    if (purchase.result.ok) commitGame(purchase.game);
    return purchase.result;
  };

  // ショップの全カテゴリから利用する購入窓口。商品種別ごとの在庫処理はドメイン層へ委譲する。
  const buyProduct = (productId) => {
    // 商品種別ごとの残高・在庫更新は productInventory に集約している。
    const purchase = purchaseProduct(gameRef.current, productId);
    // 成功した購入だけを正規化・保存対象の game state に反映する。
    if (purchase.result.ok) commitGame(purchase.game);
    return purchase.result;
  };

  const toggleFavoriteProduct = (productId) => {
    const favorites = gameRef.current.favoriteProductIds ?? [];
    const favoriteProductIds = favorites.includes(productId)
      ? favorites.filter((id) => id !== productId)
      : [...favorites, productId];
    commitGame({ ...gameRef.current, favoriteProductIds });
  };

  // 開発中の購入・配置確認専用。本番UIからは公開しない。
  const addDebugMoney = (amount = 1000) => {
    if (!debugEnabledRef.current) return;
    const money = Math.max(0, Number(gameRef.current.money) || 0) + amount;
    commitGame({ ...gameRef.current, money });
  };

  // 所持家具を部屋へ配置する窓口。
  const placeOwnedFurniture = (furnitureId, position) => {
    // 購入数を超えて配置できないかの判定はドメイン層で行う。
    const placement = placeFurniture(gameRef.current, furnitureId, position);
    if (placement.ok) commitGame(placement.game);
    return placement;
  };

  // 部屋でドラッグされた家具の位置を保存する窓口。
  const movePlacedFurniture = (instanceId, x, y) => {
    const movement = updateFurniturePosition(gameRef.current, instanceId, x, y);
    if (movement.ok) commitGame(movement.game);
    return movement.ok;
  };

  const saveFurniturePlacement = (instanceId, placement) => {
    const result = updateFurniturePlacement(gameRef.current, instanceId, placement);
    if (result.ok) commitGame(result.game);
    return result;
  };

  // 部屋から家具を片付ける窓口。家具そのものは所持したままにする。
  const removePlacedFurniture = (instanceId) => {
    const removal = removeFurniture(gameRef.current, instanceId);
    if (removal.ok) commitGame(removal.game);
    return removal.ok;
  };

  // Phase 3 only exposes future UI entry points. Completion/failure remain
  // internal domain transitions until progress evaluation is implemented.
  const startChallenge = (goalId, selectedReward, options = {}) => {
    const template = findChallengeTemplate(goalId, CHALLENGE_TEMPLATES);
    if (!template) return { ok: false, reason: 'not-found' };
    const started = startStoredChallenge(challengesRef.current, template, selectedReward, options);
    if (started.ok) {
      challengesRef.current = started.challenges;
      setChallenges(started.challenges);
    }
    return started;
  };

  const cancelChallenge = (challengeId, now) => {
    const cancelled = cancelStoredChallenge(challengesRef.current, challengeId, now);
    if (cancelled.ok) {
      challengesRef.current = cancelled.challenges;
      setChallenges(cancelled.challenges);
    }
    return cancelled;
  };

  const retryChallenge = (challengeId, selectedReward, options = {}) => {
    const previous = challengesRef.current.find((challenge) => challenge.id === challengeId);
    if (!previous || !['failed', 'cancelled'].includes(previous.status)) return { ok: false, reason: 'not-retryable' };
    return startChallenge(previous.goalId, selectedReward, { ...options, previousChallengeId: previous.id });
  };

  const recordChallengeActivity = (challengeId, value, options = {}) => {
    const recorded = recordStoredChallengeActivity(
      challengesRef.current,
      challengeCompletionsRef.current,
      challengeId,
      value,
      options,
    );
    if (!recorded.ok) return recorded;

    const activityReward = applyChallengeActivityReward(
      gameRef.current,
      recorded.challenge,
      challengeCompletionsRef.current,
      recorded.completion,
    );
    const challengeCompletions = recorded.challengeCompletions.map((completion) =>
      completion.id === recorded.completion.id ? activityReward.completion : completion,
    );
    let nextGame = activityReward.game;
    let nextChallenges = recorded.challenges;
    let nextClaims = challengeRewardClaimsRef.current;
    let completionReward = null;
    if (recorded.achieved) {
      const claimed = claimChallengeCompletionReward(nextGame, nextChallenges, nextClaims, challengeId, options.now);
      if (claimed.ok) {
        nextGame = claimed.game;
        nextChallenges = claimed.challenges;
        nextClaims = claimed.claims;
        completionReward = claimed.claim;
      }
    }
    gameRef.current = nextGame;
    challengesRef.current = nextChallenges;
    challengeCompletionsRef.current = challengeCompletions;
    challengeRewardClaimsRef.current = nextClaims;
    setGame(nextGame);
    setChallenges(nextChallenges);
    setChallengeCompletions(challengeCompletions);
    setChallengeRewardClaims(nextClaims);
    return { ...recorded, challenges: nextChallenges, challengeCompletions, normalReward: { coinsEarned: activityReward.completion.coinsEarned, statusEarned: activityReward.completion.statusEarned }, completionReward };
  };

  // Deliberately not exposed in production. It creates no activity records and
  // therefore cannot award the daily activity coin/status reward.
  const debugCompleteChallenge = (challengeId, now = new Date()) => {
    if (!debugEnabledRef.current) return { ok: false, reason: 'unavailable' };
    const current = challengesRef.current.find((challenge) => challenge.id === challengeId);
    const completed = completeAndClaimChallengeReward(
      gameRef.current,
      challengesRef.current,
      challengeRewardClaimsRef.current,
      challengeId,
      { now, completionSource: 'debug', completedProgress: current?.targetValue },
    );
    if (!completed.ok) return completed;

    gameRef.current = completed.game;
    challengesRef.current = completed.challenges;
    challengeRewardClaimsRef.current = completed.claims;
    setGame(completed.game);
    setChallenges(completed.challenges);
    setChallengeRewardClaims(completed.claims);
    return {
      ok: true,
      achieved: true,
      challenge: completed.challenge,
      progress: completed.challenge.completedProgress ?? completed.challenge.targetValue,
      completionReward: completed.claim,
      normalReward: { coinsEarned: 0, statusEarned: 0 },
      debug: true,
    };
  };

  return (
    <GoalContext.Provider value={{ activeGoal, game, profile, challenges, challengeCompletions, challengeRewardClaims, debugEnabled, setProfile, selectGoal, startOnboardingGoal, completeTask, buyFurniture, buyProduct, toggleFavoriteProduct, placeOwnedFurniture, movePlacedFurniture, saveFurniturePlacement, removePlacedFurniture, startChallenge, cancelChallenge, retryChallenge, recordChallengeActivity, refreshChallengeStatuses, ...(debugEnabled ? { addDebugMoney, debugCompleteChallenge } : {}) }}>
      {children}
    </GoalContext.Provider>
  );
};

export const useFinance = () => {
  const context = useContext(GoalContext);
  if (!context) throw new Error('useFinance must be used within a FinanceProvider');
  return context;
};
