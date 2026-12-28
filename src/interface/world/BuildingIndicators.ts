import {
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Vector3,
  type PerspectiveCamera,
} from 'three';
import {
  BUILDING_ACCESS_COLOR,
  BUILDING_ACCESS_LABEL,
  type BuildingAccessEntry,
} from '../../buildings/access/BuildingAccessCatalog';

export interface BuildingIndicatorsView {
  /** Inside an interior the world indicators are hidden (no clutter on interior view). */
  readonly inInterior: boolean;
  /** Optional override for the default context radius (metres). */
  readonly maxDistance?: number;
}

interface IndicatorItem {
  readonly entry: BuildingAccessEntry;
  readonly el: HTMLDivElement;
  readonly ring: Mesh | null;
  readonly maxDistance: number;
  shown: boolean;
  opacity: number;
  distanceText: string;
}

const ICONS: Readonly<Record<string, string>> = {
  'interior-access': '◆',
  'rooftop-access': '▲',
  accessible: '●',
  landmark: '★',
};
const DEFAULT_MAX_DISTANCE = 36;
const LANDMARK_MAX_DISTANCE = 26;
const UPDATE_INTERVAL = 0.1; // 10 Hz is plenty for world-space HUD anchors

/**
 * Discreet world-space accessibility indicators:
 * - a subtle colored ring on the ground at real accessible doors / rooftop stairs
 *   (3D, visible from a reasonable distance and occluded naturally by geometry);
 * - a lightweight HTML chip projected above the entrance only while within a
 *   reasonable context distance, fading out smoothly and hidden indoors.
 *
 * Updates are throttled to 10 Hz and only touch the DOM when a marker's
 * visibility/position bucket actually changed, so it never runs per-frame
 * layout work or floods the renderer.
 */
export class BuildingIndicators {
  public readonly object3D: Group;
  private readonly root: HTMLDivElement;
  private readonly items: IndicatorItem[] = [];
  private readonly ringGeometry: RingGeometry;
  private readonly materials = new Map<string, MeshBasicMaterial>();
  private readonly anchorVec = new Vector3();
  private readonly dirVec = new Vector3();
  private readonly ndcVec = new Vector3();
  private accumulator = UPDATE_INTERVAL;
  private rootHidden = false;

  public constructor(
    entries: readonly BuildingAccessEntry[],
    overlayRoot: HTMLElement,
    sceneRoot: { add: (object: Group) => void },
  ) {
    this.object3D = new Group();
    this.object3D.name = 'building-access-indicators';
    this.ringGeometry = new RingGeometry(0.42, 0.56, 28);

    this.root = document.createElement('div');
    this.root.className = 'building-indicators';
    overlayRoot.appendChild(this.root);

    for (const entry of entries) {
      const el = document.createElement('div');
      el.className = `building-indicator building-indicator--${entry.accessClass}`;
      el.dataset.accessId = entry.id;
      el.dataset.accessClass = entry.accessClass;
      el.dataset.buildingId = entry.buildingId;
      el.style.display = 'none';
      el.style.setProperty('--indicator-color', BUILDING_ACCESS_COLOR[entry.accessClass]);
      const icon = document.createElement('span');
      icon.className = 'building-indicator__icon';
      icon.textContent = ICONS[entry.accessClass] ?? '●';
      const text = document.createElement('span');
      text.className = 'building-indicator__text';
      text.textContent = `${entry.name} · ${BUILDING_ACCESS_LABEL[entry.accessClass]}`;
      el.appendChild(icon);
      el.appendChild(text);
      this.root.appendChild(el);

      let ring: Mesh | null = null;
      if (entry.accessClass !== 'landmark') {
        ring = new Mesh(this.ringGeometry, this.getRingMaterial(entry.accessClass));
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(entry.x, entry.y + 0.045, entry.z);
        ring.renderOrder = 2;
        ring.name = `building-access-ring-${entry.id}`;
        ring.userData.accessId = entry.id;
        this.object3D.add(ring);
      }

      this.items.push({
        entry,
        el,
        ring,
        maxDistance: entry.accessClass === 'landmark' ? LANDMARK_MAX_DISTANCE : DEFAULT_MAX_DISTANCE,
        shown: false,
        opacity: -1,
        distanceText: '',
      });
    }
    sceneRoot.add(this.object3D);
  }

  /** World-space rings (handy for tests/debug). */
  public getRing(accessId: string): Mesh | null {
    return this.items.find((item) => item.entry.id === accessId)?.ring ?? null;
  }

  public getMarkers(): readonly BuildingAccessEntry[] {
    return this.items.map((item) => item.entry);
  }

  /**
   * Advances the indicators. `deltaSeconds` drives the update throttle; the
   * camera provides the projection for the HTML chips.
   */
  public update(
    deltaSeconds: number,
    camera: PerspectiveCamera,
    view: BuildingIndicatorsView,
  ): void {
    this.accumulator += Math.max(0, deltaSeconds);
    if (this.accumulator < UPDATE_INTERVAL) {
      return;
    }
    this.accumulator = 0;
    this.refresh(camera, view);
  }

  /** Forces an immediate refresh (mode changes, teleports, seat transitions). */
  public forceUpdate(camera: PerspectiveCamera, view: BuildingIndicatorsView): void {
    this.accumulator = 0;
    this.refresh(camera, view);
  }

  private refresh(camera: PerspectiveCamera, view: BuildingIndicatorsView): void {
    const hidden = view.inInterior;
    if (this.rootHidden !== hidden) {
      this.rootHidden = hidden;
      this.root.style.display = hidden ? 'none' : '';
      this.object3D.visible = !hidden;
    }
    if (hidden) {
      return;
    }

    const width = this.root.clientWidth || (typeof window !== 'undefined' ? window.innerWidth : 1280);
    const height = this.root.clientHeight || (typeof window !== 'undefined' ? window.innerHeight : 720);
    camera.getWorldDirection(this.dirVec);

    for (const item of this.items) {
      const { entry } = item;
      const anchorY = entry.y + (entry.accessClass === 'rooftop-access' ? 2.1 : 2.25);
      this.anchorVec.set(entry.x, anchorY, entry.z);
      this.dirVec.set(0, 0, -1).applyQuaternion(camera.quaternion);
      this.ndcVec.copy(this.anchorVec).sub(camera.position);
      const forward = this.ndcVec.dot(this.dirVec);
      const distance = Math.hypot(entry.x - camera.position.x, entry.z - camera.position.z);
      const maxDistance = Math.min(item.maxDistance, view.maxDistance ?? item.maxDistance);

      let visible = forward > 0.2 && distance <= maxDistance;
      let screenX = 0;
      let screenY = 0;
      if (visible) {
        this.ndcVec.copy(this.anchorVec).project(camera);
        screenX = (this.ndcVec.x * 0.5 + 0.5) * width;
        screenY = (-this.ndcVec.y * 0.5 + 0.5) * height;
        if (this.ndcVec.x < -1.06 || this.ndcVec.x > 1.06 || this.ndcVec.y < -1.06 || this.ndcVec.y > 1.06) {
          visible = false;
        }
      }

      if (!visible) {
        if (item.shown) {
          item.shown = false;
          item.el.style.display = 'none';
        }
        continue;
      }

      if (!item.shown) {
        item.shown = true;
        item.el.style.display = '';
      }
      const opacity = Math.max(0.25, Math.min(1, (maxDistance - distance) / 7));
      if (Math.abs(opacity - item.opacity) > 0.06) {
        item.opacity = opacity;
        item.el.style.opacity = opacity.toFixed(2);
      }
      const roundedDistance = Math.max(1, Math.round(distance));
      const distanceText = `${roundedDistance} m`;
      if (distanceText !== item.distanceText) {
        item.distanceText = distanceText;
        item.el.dataset.distance = distanceText;
      }
      const transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0)`;
      if (item.el.style.transform !== transform) {
        item.el.style.transform = transform;
      }
    }
  }

  private getRingMaterial(accessClass: string): MeshBasicMaterial {
    const existing = this.materials.get(accessClass);
    if (existing) return existing;
    const material = new MeshBasicMaterial({
      color: BUILDING_ACCESS_COLOR[accessClass as keyof typeof BUILDING_ACCESS_COLOR] ?? '#ffffff',
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
    });
    this.materials.set(accessClass, material);
    return material;
  }

  public dispose(): void {
    this.object3D.removeFromParent();
    this.root.remove();
    this.ringGeometry.dispose();
    for (const material of this.materials.values()) {
      material.dispose();
    }
    this.materials.clear();
    this.items.length = 0;
  }
}
