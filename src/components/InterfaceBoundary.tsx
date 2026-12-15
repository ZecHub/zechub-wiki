"use client";

import { Component, type ReactNode } from "react";

type BoundaryProps = {
  children: ReactNode;
  fallback: ReactNode;
};

type BoundaryState = {
  failed: boolean;
};

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function InterfaceBoundary({ children, fallback }: BoundaryProps) {
  return <Boundary fallback={fallback}>{children}</Boundary>;
}
