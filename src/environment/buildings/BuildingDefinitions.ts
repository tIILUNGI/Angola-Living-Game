import type {
  ConcreteKey,
  FabricKey,
  FrameKey,
  PlasterKey,
  RoofKey,
  TrimKey,
} from '../materials/MaterialKeys';
import type { Facing, Point2 } from '../../world/WorldCoordinates';

export type BuildingKind = 'house-single' | 'house-two' | 'apartment' | 'shop' | 'mixed-use';

export interface StorefrontDefinition {
  /** Fictional, readable commercial name shown on the facade. */
  readonly sign: string;
  readonly background: string;
  readonly foreground?: string;
  /** Number of display bays along the frontage (1-3). */
  readonly bays: number;
  readonly awning?: FabricKey;
  /** Optional secondary sign for a second bay. */
  readonly secondarySign?: string;
}

export interface WindowStyle {
  /** Number of window bays on the front facade for upper floors. */
  readonly columns: number;
  /** Number of windows on each long side per upper floor. */
  readonly sideColumns: number;
  readonly shutters?: boolean;
  readonly grilles?: boolean;
  /** Floor indexes (0 = ground) with balconies on the front. */
  readonly balconies?: readonly number[];
}

export type DataProvenance = 'confirmed' | 'approximate' | 'procedural-fill';

/**
 * Entrance contract for interactive buildings. The door, interaction point and
 * exit/approach position are all derived from this metadata, so the visible
 * door, the collision/sidewalk layout and the gameplay prompt stay aligned.
 */
export interface BuildingEntranceDefinition {
  /** Prompt action, e.g. "Entrar em casa". */
  readonly label: string;
  /** Interior definition loaded on interaction. */
  readonly interiorId: string;
  /** Door anchor along the front facade in local +X (metres from centre). */
  readonly doorLocalX?: number;
  /** Maximum interaction distance from the door anchor (metres). */
  readonly radius?: number;
  /** Distance in front of the facade where the approach/exit point sits. */
  readonly approachDistance?: number;
}

export interface BuildingDefinition {
  readonly id: string;
  readonly name: string;
  readonly kind: BuildingKind;
  readonly facing: Facing;
  readonly center: Point2;
  /** Local width along the facade (metres). */
  readonly width: number;
  /** Local depth from facade to back (metres). */
  readonly depth: number;
  readonly floors: number;
  readonly floorHeight: number;
  /** Height of the main wall top / eave above the pavement (metres). */
  readonly wallHeight: number;
  readonly wall: PlasterKey | ConcreteKey;
  readonly plinth?: 'concrete' | 'concrete-light' | 'concrete-dark';
  readonly trim: TrimKey;
  readonly frame: FrameKey;
  readonly roof: RoofKey;
  readonly roofType: 'flat' | 'gable' | 'hip';
  readonly roofRise?: number;
  readonly windows: WindowStyle;
  readonly storefront?: StorefrontDefinition;
  readonly porch?: boolean;
  readonly waterTank?: boolean;
  readonly rooftopRoom?: boolean;
  readonly accent?: 'ceramic' | 'ceramic-blue';
  /** Present only on buildings with an implemented, enterable interior. */
  readonly entrance?: BuildingEntranceDefinition;
  /** Distinguishes real-reference geometry from approximate/procedural fill. */
  readonly provenance?: DataProvenance;
}
