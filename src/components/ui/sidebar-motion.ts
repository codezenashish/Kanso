import type { Transition } from 'motion/react';

export const sidebarSpring: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 38,
  mass: 0.8,
  bounce: 0,
};

export const sidebarContentTransition: Transition = {
  duration: 0.14,
  ease: [0.22, 1, 0.36, 1],
};
