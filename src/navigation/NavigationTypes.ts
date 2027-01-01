export interface NavPoint {
  readonly x: number;
  readonly z: number;
}

export interface NavPath {
  readonly points: readonly NavPoint[];
  readonly destination: NavPoint;
}

export type NavigationStatus = 'idle' | 'active' | 'arrived' | 'blocked' | 'cancelled';
