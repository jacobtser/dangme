"use client";

import { MotionConfig, type Variants } from "framer-motion";
import type { ReactNode } from "react";

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function Providers({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

/**
 * Layout wrappers kept for the pages that use them. They no longer animate:
 * fade-in on every section hid content until it was scrolled to and read as
 * template motion. Motion now only answers what the learner does.
 */
export function Reveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}) {
  return <div className={className}>{children}</div>;
}

export const staggerParent: Variants = { hidden: {}, show: {} };
export const staggerChild: Variants = { hidden: {}, show: {} };

export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

export function StaggerItem({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}

export function MotionCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={className}>{children}</div>;
}
