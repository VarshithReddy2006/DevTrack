import type { Transition, Variants } from 'framer-motion';

/** Signature Studio Daylight slow-motion deceleration curve. */
export const CINEMATIC_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const CINEMATIC_TRANSITION: Transition = {
  duration: 0.9,
  ease: CINEMATIC_EASE,
};

export const VIEWPORT_ONCE = {
  once: false,
  amount: 0.18,
} as const;

export const VIEWPORT_REPEAT = {
  once: false,
  amount: 0.18,
} as const;

export const fadeUpSlow: Variants = {
  hidden: { opacity: 0, y: 28 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.85,
      delay,
      ease: CINEMATIC_EASE,
    },
  }),
};

export const slideFromLeftSlow: Variants = {
  hidden: { opacity: 0, x: -36 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.95, ease: CINEMATIC_EASE },
  },
};

export const slideFromRightSlow: Variants = {
  hidden: { opacity: 0, x: 36 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.95, ease: CINEMATIC_EASE },
  },
};
