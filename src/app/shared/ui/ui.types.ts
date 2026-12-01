export const BET_SIGNS = ['1', 'X', '2'] as const;
export type BetSign = typeof BET_SIGNS[number];
export type PredictionState = 'unselected' | 'selected' | 'correct' | 'incorrect';
