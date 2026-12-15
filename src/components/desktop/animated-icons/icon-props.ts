import type { SVGProps } from "react";

export type AnimatedIconProps = Omit<
  SVGProps<SVGSVGElement>,
  | "ref"
  | "onAnimationStart"
  | "onAnimationEnd"
  | "onAnimationIteration"
  | "onDrag"
  | "onDragEnd"
  | "onDragEnter"
  | "onDragExit"
  | "onDragLeave"
  | "onDragOver"
  | "onDragStart"
  | "onDrop"
  | "strokeWidth"
  | "values"
  | "fx"
> & {
  size?: number;
  strokeWidth?: number;
};
