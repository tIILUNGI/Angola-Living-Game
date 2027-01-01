export interface NavigationConfiguration {
  /** Grid cell size in metres. Smaller = more precise but larger grid. */
  readonly cellSize: number;
  /** Extra clearance added to player radius when baking obstacles. */
  readonly clearance: number;
  /** Distance from destination considered "arrived". */
  readonly arrivalDistance: number;
  /** Deviation from route that triggers recomputation. */
  readonly rerouteDistance: number;
}

export const DEFAULT_NAVIGATION_CONFIGURATION: NavigationConfiguration = {
  cellSize: 2,
  clearance: 0.45,
  arrivalDistance: 1.8,
  rerouteDistance: 3.5,
};
