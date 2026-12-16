export const duration = { instant: 100, fast: 160, base: 240, slow: 400, hero: 700 } as const;
export const easeOut = [0.22, 1, 0.36, 1] as const;
export const easeIn = [0.4, 0, 1, 1] as const;
export const gentleSpring = { type: "spring", duration: 0.3, bounce: 0.08 } as const;
export const distance = { small: 8, medium: 16 } as const;
export const stagger = { interval: 60, limit: 8 } as const;
export const filterMotionLimit = 12;

export const adminMotion = { quick: 120, standard: 180, chart: 220, distance: 6, rowDelay: 40, rowLimit: 10 } as const;
