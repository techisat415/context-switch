export const BALANCE = {
  maxAccumulatorMs: 500,
  breakMs: 5000,
  breakEnergyPerSec: 4,
  breakFocusPerSec: 3,
  passiveFocusPerSec: 1,
  ramThreshold: 70,
  switchFocusCost: 5,
  clearMemoryFocusCost: 10,
  distractionMs: {
    low: 3000,
    medium: 4500,
    high: 6000,
  },
  distractionPerDifficultyMs: 500,
  distractionMaxMs: 8000,
} as const;
