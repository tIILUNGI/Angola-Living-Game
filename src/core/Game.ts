import { ControlsHint } from '../interface/ControlsHint';
import { FpsMonitor } from '../interface/FpsMonitor';
import { MapController } from '../interface/map/MapController';
import type { MapWorldData } from '../interface/map/MapRenderer';
import { InteractionPrompt } from '../interface/interactions/InteractionPrompt';
import { WardrobeUI } from '../interface/wardrobe/WardrobeUI';
import { Player } from '../player/Player';
import { PlayerController, type PlayerDebugState } from '../player/PlayerController';
import { PlayerInput } from '../player/PlayerInput';
import { DEFAULT_APPEARANCE, type PlayerAppearance } from '../player/appearance/PlayerAppearance';
import { checkWebGLSupport } from '../utils/WebGL';
import { CameraController } from '../world/CameraController';
import { WorldBuilder, type BuiltWorld, type WorldBuildStats } from '../world/WorldBuilder';
import { wrapAngle } from '../player/PlayerMovement';
import { NavigationGrid } from '../navigation/NavigationGrid';
import { NavigationController } from '../navigation/NavigationController';
import { DEFAULT_NAVIGATION_CONFIGURATION } from '../navigation/NavigationConfiguration';
import { LANDMARK_CATALOG, MAP_LOT_CATALOG, MAP_POIS, WORLD_DATA } from '../data/world/prenda';
import { TIME_OF_DAY_LABELS, type TimeOfDay } from '../environment/lighting/LightingSystem';
import { InteractionController } from '../buildings/interactions/InteractionController';
import { InteriorController } from '../buildings/interiors/InteriorController';
import type { InteriorInstance } from '../buildings/interiors/InteriorRuntime';
import { findNearestInteriorInteraction } from '../buildings/interiors/InteriorTypes';
import { createPlayerHomeInteraction, PLAYER_HOME_INTERIOR } from '../world/properties/PlayerHome';
import { createPrivateHouseBlockedInteraction, createSupermarketInteraction, SUPERMARKET_INTERIOR } from '../world/properties/PublicBuildings';
import {
  getQualitySettings,
  qualityFromDigit,
  type GraphicsQuality,
  type QualityLevel,
} from '../world/WorldConfiguration';
import { DEFAULT_GAME_CONFIGURATION, type GameConfiguration } from './GameConfiguration';
import { GameLoop } from './GameLoop';
import { SceneManager } from './SceneManager';

export interface GameDebugState {
  readonly version: string;
  readonly quality: GraphicsQuality;
  readonly player: PlayerDebugState;
  readonly camera: {
    readonly yaw: number;
    readonly pitch: number;
    readonly mode: string;
    readonly position: { x: number; y: number; z: number };
    readonly occluded: boolean;
  };
  readonly fps: number | null;
  readonly world: WorldBuildStats;
  readonly render: {
    readonly calls: number;
    readonly triangles: number;
    readonly geometries: number;
    readonly textures: number;
  };
  readonly navigation: {
    readonly status: string;
    readonly destination: { x: number; z: number } | null;
    readonly routePoints: number;
  };
  readonly interior: string | null;
  readonly timeOfDay: TimeOfDay;
}

export class Game {
  private readonly config: GameConfiguration;
  private readonly sceneManager: SceneManager;
  private readonly world: BuiltWorld;
  private readonly loop: GameLoop;
  private readonly fpsMonitor: FpsMonitor | null;
  private readonly controlsHint: ControlsHint | null;
  private readonly player: PlayerController;
  private readonly cameraController: CameraController;
  private readonly keyHandler: (event: KeyboardEvent) => void;
  private readonly navigation: NavigationController;
  private readonly map: MapController;
  private readonly mapWorld: MapWorldData;
  private readonly interaction: InteractionController;
  private readonly interactionPrompt: InteractionPrompt;
  private readonly interiorController: InteriorController;
  private readonly wardrobe: WardrobeUI;
  private appearance: PlayerAppearance = DEFAULT_APPEARANCE;
  private readonly playerHomeInteraction = createPlayerHomeInteraction();
  private readonly supermarketInteraction = createSupermarketInteraction();
  private readonly privateHouseInteraction = createPrivateHouseBlockedInteraction();
  /** Active interior session: instance + world exit target (typed, no hidden fields). */
  private interiorSession: {
    readonly interiorId: string;
    readonly exitTarget: { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number };
    readonly instance: InteriorInstance;
  } | null = null;
  private promptTimer: number | null = null;
  private quality: GraphicsQuality;
  private inspectCamera: {
    readonly position: { x: number; y: number; z: number };
    readonly target: { x: number; y: number; z: number };
  } | null = null;
  private disposed = false;

  public constructor(
    canvas: HTMLCanvasElement,
    overlayRoot: HTMLElement,
    config: GameConfiguration = DEFAULT_GAME_CONFIGURATION,
  ) {
    this.config = config;

    const webgl = checkWebGLSupport();
    if (!webgl.supported) {
      throw new Error(webgl.reason ?? 'WebGL não é suportado neste ambiente.');
    }

    this.sceneManager = new SceneManager(canvas, config);

    // Build the district and its matching collision/camera model.
    const builder = new WorldBuilder({
      halfExtent: config.world.halfExtent,
      groundY: config.world.groundY,
      sidewalkHeight: config.world.sidewalkHeight,
      plazaHeight: config.world.plazaHeight,
    });
    this.world = builder.build();
    this.sceneManager.scene.add(this.world.root);

    const spawn = this.world.stats.spawn;
    const input = new PlayerInput();
    const playerView = new Player();
    this.player = new PlayerController(
      config.player,
      this.world.collision,
      input,
      playerView,
      {
        x: spawn.x,
        y: config.world.groundY,
        z: spawn.z,
        facingYaw: spawn.facingYaw,
      },
    );
    this.sceneManager.scene.add(playerView.object3D);

    this.cameraController = new CameraController(
      this.sceneManager.camera,
      canvas,
      config.camera,
      {
        // Indoors the structural walls/ceiling/furniture occlude the camera;
        // outdoors the district buildings and large props do.
        getOccluders: () => this.interiorController.getActive()?.cameraBoxes ?? this.world.cameraBoxes,
      },
    );
    // Place the orbit camera behind the player's initial facing direction.
    this.cameraController.yaw = wrapAngle(spawn.facingYaw - Math.PI);

    this.fpsMonitor = config.showFpsMonitor ? new FpsMonitor(overlayRoot) : null;
    this.controlsHint = config.showControlsHint ? new ControlsHint(overlayRoot) : null;
    this.controlsHint?.setQuality(qualityLabelOf(config.quality));

    const navGrid = new NavigationGrid({
      halfExtent: config.world.halfExtent,
      boxes: this.world.collision.getBoxes(),
      circles: this.world.collision.getCircles(),
      config: DEFAULT_NAVIGATION_CONFIGURATION,
    });
    this.navigation = new NavigationController(navGrid, DEFAULT_NAVIGATION_CONFIGURATION);

    this.mapWorld = {
      size: this.world.stats.sizeMeters,
      roads: WORLD_DATA.roads.map((r) =>
        'points' in r
          ? { points: r.points.map((p) => ({ x: p.x, z: p.z })), width: r.width, sidewalkWidth: r.sidewalkWidth, kind: r.kind }
          : { axis: r.axis, center: r.center, width: r.width, sidewalkWidth: r.sidewalkWidth, kind: r.kind },
      ),
      buildings: WORLD_DATA.buildings.map((b) => ({ x: b.center.x, z: b.center.z, width: b.width, depth: b.depth, facing: b.facing, kind: b.kind, provenance: b.provenance })),
      plaza: WORLD_DATA.plaza.bounds,
      pois: MAP_POIS.map((p) => ({ id: p.id, name: p.name, x: p.x, z: p.z, navigable: p.navigable, kind: p.kind, provenance: p.provenance })),
      lots: MAP_LOT_CATALOG.map((l) => ({ id: l.id, name: l.name, kind: l.kind, status: l.status, x: l.x, z: l.z, navigable: l.navigable, notes: l.notes })),
      pendingReferences: [
        // Pending landmarks without a provisional in-slice POI. The supermarket's
        // real location is pending too, but it is already represented by
        // `poi-supermercado-arreiou-prenda` (procedural-fill) so it is not
        // duplicated here.
        ...LANDMARK_CATALOG.filter(
          (entry) => entry.status === 'pending' && !MAP_POIS.some((poi) => poi.id === `poi-${entry.id}`),
        ).map((entry) => ({
          id: entry.id,
          name: entry.name,
          kind: entry.kind,
          notes: entry.notes,
        })),
        ...MAP_LOT_CATALOG.filter((lot) => !lot.navigable).map((lot) => ({
          id: lot.id,
          name: lot.name,
          kind: lot.kind,
          notes: lot.notes,
        })),
      ],
      legend: [
        { label: 'Confirmado', color: '#7fd18a' },
        { label: 'Aproximado', color: '#f2c14e' },
        { label: 'Procedural-fill', color: '#d99a5b' },
        { label: 'Pendente', color: '#8f887d' },
      ],
    };

    this.map = new MapController(overlayRoot, this.mapWorld, {
      onDestinationSelected: (point) => {
        // The map is a modal: ignore destinations while inside an interior.
        if (this.interiorController.isInside()) {
          return;
        }
        this.navigation.setDestination(point, { x: this.player.movement.position.x, z: this.player.movement.position.z });
      },
      onCancelNavigation: () => {
        this.navigation.cancel();
      },
      onMapOpenChange: (open) => {
        if (open) {
          this.player.input.setEnabled(false);
          this.cameraController.setEnabled(false);
        } else {
          this.refreshInputState();
        }
      },
    });

    this.interactionPrompt = new InteractionPrompt(overlayRoot);
    this.wardrobe = new WardrobeUI(overlayRoot);
    this.interaction = new InteractionController();
    this.interaction.setPoints([this.playerHomeInteraction, this.supermarketInteraction, this.privateHouseInteraction]);
    this.interiorController = new InteriorController();
    this.interiorController.register(PLAYER_HOME_INTERIOR);
    this.interiorController.register(SUPERMARKET_INTERIOR);

    this.quality = getQualitySettings(config.quality);
    this.applyQualitySettings(this.quality);

    this.keyHandler = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) {
        return;
      }
      const level = qualityFromDigit(event.code);
      if (level) {
        this.setQuality(level);
      }
    };
    window.addEventListener('keydown', this.keyHandler);

    this.loop = new GameLoop((deltaSeconds) => {
      this.update(deltaSeconds);
      this.render();
    }, config.maxDeltaSeconds);
  }

  public start(): void {
    if (this.disposed) {
      throw new Error('Não é possível iniciar um jogo que já foi destruído.');
    }
    this.loop.start();
  }

  public stop(): void {
    this.loop.stop();
  }

  public setQuality(level: QualityLevel): GraphicsQuality {
    if (this.disposed) {
      return this.quality;
    }
    const quality = this.sceneManager.applyQuality(level);
    this.quality = quality;
    this.applyQualitySettings(quality);
    this.controlsHint?.setQuality(quality.label);
    return quality;
  }

  public getQuality(): GraphicsQuality {
    return this.quality;
  }

  public teleportPlayer(x: number, z: number, facingYaw: number = this.player.movement.facingYaw): void {
    const movement = this.player.movement;
    const limit = this.world.collision.halfExtent - 0.35;
    const clampedX = Math.min(limit, Math.max(-limit, x));
    const clampedZ = Math.min(limit, Math.max(-limit, z));
    movement.position.x = clampedX;
    movement.position.z = clampedZ;
    movement.position.y = this.world.collision.groundHeightAt(clampedX, clampedZ);
    movement.velocity.x = 0;
    movement.velocity.y = 0;
    movement.velocity.z = 0;
    movement.grounded = true;
    movement.facingYaw = facingYaw;
    this.cameraController.snapTarget();
  }

  public setCameraLook(yaw: number, pitch?: number): void {
    this.cameraController.yaw = wrapAngle(yaw);
    if (pitch !== undefined) {
      this.cameraController.pitch = Math.min(
        this.config.camera.maxPitch,
        Math.max(this.config.camera.minPitch, pitch),
      );
    }
  }

  public setInspectCamera(
    position: { x: number; y: number; z: number },
    target: { x: number; y: number; z: number },
  ): void {
    this.inspectCamera = { position: { ...position }, target: { ...target } };
  }

  public clearInspectCamera(): void {
    this.inspectCamera = null;
  }

  public dispose(): void {
    if (this.disposed) {
      return;
    }

    this.disposed = true;
    this.clearPromptTimer();
    this.interiorSession = null;
    window.removeEventListener('keydown', this.keyHandler);
    this.loop.stop();
    this.fpsMonitor?.dispose();
    this.controlsHint?.dispose();
    this.map.dispose();
    this.interactionPrompt.dispose();
    this.wardrobe.dispose();
    this.interiorController.dispose(this.sceneManager.scene);
    this.player.dispose();
    this.cameraController.dispose();
    this.world.dispose();
    this.sceneManager.dispose();
  }

  public isRunning(): boolean {
    return this.loop.isRunning();
  }

  public getVersion(): string {
    return this.config.version;
  }

  public getDebugState(): GameDebugState {
    const camPos = this.sceneManager.camera.position;
    const info = this.sceneManager.renderer.info;
    const nav = this.navigation.getState();
    return {
      version: this.config.version,
      quality: this.quality,
      player: this.player.getDebugState(),
      camera: {
        yaw: this.cameraController.yaw,
        pitch: this.cameraController.pitch,
        mode: this.cameraController.getMode(),
        position: { x: camPos.x, y: camPos.y, z: camPos.z },
        occluded: this.cameraController.isOccluded,
      },
      fps: this.fpsMonitor?.currentFps ?? null,
      world: this.world.stats,
      render: {
        calls: info.render.calls,
        triangles: info.render.triangles,
        geometries: info.memory.geometries,
        textures: info.memory.textures,
      },
      navigation: {
        status: nav.status,
        destination: nav.destination ? { x: nav.destination.x, z: nav.destination.z } : null,
        routePoints: nav.route.length,
      },
      interior: this.interiorController.getActiveId(),
      timeOfDay: this.sceneManager.lighting.getTimeOfDay(),
    };
  }

  private applyQualitySettings(quality: GraphicsQuality): void {
    this.world.materials.setAnisotropy(quality.anisotropy);
  }

  private update(deltaSeconds: number): void {
    const modalOpen = this.map.isOpen || this.wardrobe.isOpen();
    // Modal UI (map, wardrobe) captures the keyboard: E/V are ignored while open.
    if (!modalOpen) {
      if (this.player.input.consumeViewToggle()) {
        this.toggleCameraMode();
      }
      if (this.player.input.consumeInteract()) {
        this.handleInteract();
      }
    }

    this.player.update(deltaSeconds, this.cameraController.yaw);
    const pos = this.player.movement.position;
    const inside = this.interiorController.isInside();

    // Interior exit/furniture prompts vs. world prompts and navigation.
    if (inside) {
      this.updateInteriorInteraction();
    } else {
      this.navigation.update({ x: pos.x, z: pos.z });
      this.updateWorldInteractionPrompt();
    }

    const nav = this.navigation.getState();
    const activeInterior = inside ? this.interiorController.getActive() : null;
    const session = this.interiorSession;
    // Inside an interior the minimap shows the interior identification instead
    // of a fake world position, and navigation destinations are disabled.
    const mapPosition = activeInterior && session
      ? { x: session.exitTarget.x, z: session.exitTarget.z }
      : { x: pos.x, z: pos.z };
    this.map.update({
      playerX: mapPosition.x,
      playerZ: mapPosition.z,
      playerYaw: this.player.movement.facingYaw,
      destination: inside ? null : nav.destination,
      route: inside ? [] : nav.route,
      status: inside ? 'idle' : nav.status,
      interiorName: activeInterior ? activeInterior.definition.name : null,
    });

    const camera = this.sceneManager.camera;
    if (this.inspectCamera) {
      const { position, target } = this.inspectCamera;
      camera.position.set(position.x, position.y, position.z);
      camera.lookAt(target.x, target.y, target.z);
    } else {
      const velocity = this.player.movement.velocity;
      const isMoving = Math.hypot(velocity.x, velocity.z) > 0.15;
      const axes = this.player.input.getAxes();
      const isMovingForward = isMoving && axes.z > 0;
      this.cameraController.update(deltaSeconds, this.player.movement.position, {
        playerFacingYaw: this.player.movement.facingYaw,
        isMoving,
        isMovingForward,
        indoor: inside,
        firstPersonEyeHeight: 1.55,
      });
    }
    this.sceneManager.lighting.update(camera.position);
    this.fpsMonitor?.update(deltaSeconds);
  }

  /** Re-enables input/camera only when no modal UI is currently capturing them. */
  private refreshInputState(): void {
    const modalOpen = this.map.isOpen || this.wardrobe.isOpen();
    this.player.input.setEnabled(!modalOpen);
    this.cameraController.setEnabled(!modalOpen);
  }

  private toggleCameraMode(): void {
    const mode = this.cameraController.toggleMode();
    this.player.view.object3D.visible = mode !== 'first';
    this.cameraController.snapTarget();
  }

  private updateWorldInteractionPrompt(): void {
    const pos = this.player.movement.position;
    const state = this.interaction.update(pos.x, pos.z);
    if (!state.prompt) {
      this.interactionPrompt.hide();
      return;
    }
    this.interactionPrompt.show(state.prompt.text, state.prompt.allowed, state.prompt.reason);
  }

  private updateInteriorInteraction(): void {
    const active = this.interiorController.getActive();
    if (!active) {
      this.interactionPrompt.hide();
      return;
    }
    // Transient feedback (rest/info) owns the prompt while it is visible.
    if (this.promptTimer !== null) {
      return;
    }
    const pos = this.player.movement.position;
    const nearest = findNearestInteriorInteraction(active.definition, pos.x, pos.z);
    if (nearest) {
      this.interactionPrompt.show(nearest.prompt, true);
    } else {
      this.interactionPrompt.hide();
    }
  }

  private handleInteract(): void {
    if (this.interiorController.isInside()) {
      this.handleInteriorInteract();
      return;
    }
    const pos = this.player.movement.position;
    const result = this.interaction.tryInteract(pos.x, pos.z);
    if (!result) return;
    if (result.kind === 'denied') {
      this.interactionPrompt.show(`E — ${result.point.label}`, false, result.reason);
      return;
    }
    if (result.kind === 'enter') {
      this.enterInterior(result.point.interiorId, result.point.exitTarget);
    }
  }

  private handleInteriorInteract(): void {
    const active = this.interiorController.getActive();
    if (!active) return;
    const pos = this.player.movement.position;
    const nearest = findNearestInteriorInteraction(active.definition, pos.x, pos.z);
    if (!nearest) return;
    switch (nearest.kind) {
      case 'exit':
        this.exitInterior();
        break;
      case 'wardrobe':
        this.openWardrobe();
        break;
      case 'rest': {
        // Day/night hook: resting advances the lighting phase (morning → afternoon → dusk → night).
        const phase = this.sceneManager.lighting.advanceTimeOfDay();
        const label = TIME_OF_DAY_LABELS[phase];
        this.showTransientPrompt(
          `Descansaste. O tempo avança para: ${label}.`,
          nearest.durationMs ?? 2200,
        );
        break;
      }
      case 'info':
        this.showTransientPrompt(nearest.message ?? nearest.prompt, nearest.durationMs ?? 2200);
        break;
    }
  }

  private placePlayer(x: number, y: number, z: number, facingYaw: number, cameraYaw: number): void {
    const movement = this.player.movement;
    movement.position.x = x;
    movement.position.y = y;
    movement.position.z = z;
    movement.velocity.x = 0;
    movement.velocity.y = 0;
    movement.velocity.z = 0;
    movement.grounded = true;
    movement.facingYaw = facingYaw;
    this.cameraController.yaw = wrapAngle(cameraYaw);
    this.cameraController.snapTarget();
  }

  private enterInterior(interiorId: string, exitTarget: { x: number; y: number; z: number; yaw: number }): void {
    if (this.interiorController.isInside()) return;
    const instance = this.interiorController.enter(interiorId, this.sceneManager.scene, this.world.materials);
    this.world.root.visible = false;
    this.navigation.cancel();
    this.interiorSession = {
      interiorId,
      exitTarget: { x: exitTarget.x, y: exitTarget.y, z: exitTarget.z, yaw: exitTarget.yaw },
      instance,
    };
    this.player.setCollision(instance.collision);
    const spawn = instance.definition.entrySpawn;
    this.placePlayer(spawn.x, spawn.y, spawn.z, spawn.yaw, spawn.yaw - Math.PI);
    this.clearPromptTimer();
    this.interactionPrompt.hide();
  }

  private exitInterior(): void {
    const session = this.interiorSession;
    if (!session) return;
    const exitTarget = session.exitTarget;
    this.interiorSession = null;
    this.clearPromptTimer();
    this.interiorController.exit(this.sceneManager.scene);
    this.world.root.visible = true;
    // Day/night phase may have changed while indoors: refresh the static shadow map.
    this.sceneManager.lighting.requestShadowRefresh();
    this.player.setCollision(this.world.collision);
    this.placePlayer(exitTarget.x, exitTarget.y, exitTarget.z, exitTarget.yaw, exitTarget.yaw - Math.PI);
    this.interactionPrompt.hide();
  }

  private openWardrobe(): void {
    this.clearPromptTimer();
    // The wardrobe preview must be visible even when the player was in
    // first-person: temporarily pull the camera to third-person, then restore.
    const previousMode = this.cameraController.getMode();
    if (previousMode === 'first') {
      this.cameraController.setMode('third');
      this.cameraController.snapTarget();
    }
    this.player.view.object3D.visible = true;
    const finish = (): void => {
      const mode = previousMode;
      this.cameraController.setMode(mode);
      this.player.view.object3D.visible = mode !== 'first';
      this.cameraController.snapTarget();
      this.refreshInputState();
    };
    this.wardrobe.open(this.appearance, {
      onPreview: (appearance) => {
        this.appearance = appearance;
        this.player.applyAppearance(appearance);
      },
      onConfirm: (appearance) => {
        this.appearance = appearance;
        this.player.applyAppearance(appearance);
        finish();
      },
      onCancel: (original) => {
        this.player.applyAppearance(original);
        finish();
      },
    });
    // The wardrobe is modal: freeze movement, mouse-look and pending E/V presses.
    this.refreshInputState();
  }

  private showTransientPrompt(text: string, durationMs: number): void {
    this.clearPromptTimer();
    this.interactionPrompt.show(text, true);
    this.promptTimer = window.setTimeout(() => {
      this.promptTimer = null;
      if (!this.disposed && this.interiorController.isInside()) {
        this.interactionPrompt.hide();
      }
    }, durationMs);
  }

  private clearPromptTimer(): void {
    if (this.promptTimer !== null) {
      window.clearTimeout(this.promptTimer);
      this.promptTimer = null;
    }
  }

  private render(): void {
    this.sceneManager.render();
  }
}

function qualityLabelOf(level: QualityLevel): string {
  return getQualitySettings(level).label;
}
