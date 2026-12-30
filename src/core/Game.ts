import { ControlsHint } from '../interface/ControlsHint';
import { PlayerHud } from '../interface/PlayerHud';
import { MobileControls } from '../interface/MobileControls';
import { SettingsMenu } from '../interface/SettingsMenu';
import { PlayerNeeds } from '../player/PlayerNeeds';
import { loadGameSettings, saveGameSettings, type GameSettingsState } from './GameSettings';
import { NightLights, createPrendaNightLights } from '../world/NightLights';
import { StreetLamps, createPrendaStreetLamps } from '../world/StreetLamps';
import { FpsMonitor } from '../interface/FpsMonitor';
import { PerfOverlay } from '../interface/PerfOverlay';
import { MapController } from '../interface/map/MapController';
import type { MapWorldData } from '../interface/map/MapRenderer';
import { InteractionPrompt } from '../interface/interactions/InteractionPrompt';
import { NavigationHud, navigationBearing, pickNavigationTarget } from '../interface/navigation/NavigationHud';
import { WardrobeUI } from '../interface/wardrobe/WardrobeUI';
import { BuildingIndicators } from '../interface/world/BuildingIndicators';
import {
  BUILDING_ACCESS_CATALOG,
  BUILDING_ACCESS_COLOR,
  BUILDING_ACCESS_LABEL,
  getBuildingAccessClass,
} from '../buildings/access/BuildingAccessCatalog';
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
import type { TimeOfDay } from '../environment/lighting/LightingSystem';
import { InteractionController } from '../buildings/interactions/InteractionController';
import { InteriorController } from '../buildings/interiors/InteriorController';
import type { InteriorInstance } from '../buildings/interiors/InteriorRuntime';
import { findNearestInteriorInteraction } from '../buildings/interiors/InteriorTypes';
import { createPlayerHomeInteraction, PLAYER_HOME_INTERIOR } from '../world/properties/PlayerHome';
import { createPrivateHouseBlockedInteraction, createSupermarketInteraction, SUPERMARKET_INTERIOR } from '../world/properties/PublicBuildings';
import { CANTINA_INTERIOR, createCantinaInteraction } from '../world/properties/CantinaMamadou';
import { CantinaShopUI } from '../interface/CantinaShopUI';
import { LOTE11_ROOFTOP } from '../world/properties/Lote11Rooftop';
import { buildSeatPoints, SeatController, type SeatPoint } from '../systems/SeatSystem';
import { NPCManager } from '../npc/NPCManager';
import {
  getQualitySettings,
  qualityFromDigit,
  type GraphicsQuality,
  type QualityLevel,
} from '../world/WorldConfiguration';
import { DEFAULT_GAME_CONFIGURATION, type GameConfiguration } from './GameConfiguration';
import { GameLoop } from './GameLoop';
import { SceneManager } from './SceneManager';

import { VehicleManager } from '../vehicles/systems/VehicleManager';
import { VehicleHud } from '../vehicles/systems/VehicleHud';
import type { Vehicle } from '../vehicles/core/Vehicle';
import { resolveCameraOcclusion } from '../physics/CameraCollision';

export interface GameDebugState {
  readonly version: string;
  readonly quality: GraphicsQuality;
  readonly player: PlayerDebugState;
  readonly seated: boolean;
  readonly camera: {
    readonly yaw: number;
    readonly pitch: number;
    readonly mode: string;
    readonly position: { x: number; y: number; z: number };
    readonly occluded: boolean;
    /** True while the seated panoramic camera is active. */
    readonly panoramic: boolean;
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
  readonly npcs: {
    readonly total: number;
    readonly active: number;
    readonly sleeping: number;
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
  private readonly perfOverlay: PerfOverlay;
  private readonly controlsHint: ControlsHint | null;
  private readonly playerNeeds: PlayerNeeds;
  private readonly nightLights: NightLights;
  private readonly streetLamps: StreetLamps;
  private gameSettings: GameSettingsState;
  private nightApproachCooldown = 8;
  private readonly playerHud: PlayerHud;
  private readonly mobileControls: MobileControls;
  private readonly settingsMenu: SettingsMenu;
  private readonly player: PlayerController;
  private readonly cameraController: CameraController;
  private readonly keyHandler: (event: KeyboardEvent) => void;
  private readonly navigation: NavigationController;
  private readonly map: MapController;
  private readonly mapWorld: MapWorldData;
  private readonly interaction: InteractionController;
  private readonly interactionPrompt: InteractionPrompt;
  private readonly navHud: NavigationHud;
  private readonly buildingIndicators: BuildingIndicators;
  private indicatorContextKey = '';
  private readonly interiorController: InteriorController;
  private readonly wardrobe: WardrobeUI;
  private readonly vehicles: VehicleManager;
  private readonly vehicleHud: VehicleHud;
  private drivingVehicle: Vehicle | null = null;
  private vehicleCameraMode: 'third' | 'first' = 'third';
  private vehicleCameraPos = { x: 0, y: 3, z: 0 };
  private vehicleCameraLook = { x: 0, y: 1, z: 0 };
  private appearance: PlayerAppearance = DEFAULT_APPEARANCE;
  private readonly playerHomeInteraction = createPlayerHomeInteraction();
  private readonly supermarketInteraction = createSupermarketInteraction();
  private readonly privateHouseInteraction = createPrivateHouseBlockedInteraction();
  private readonly cantinaInteraction = createCantinaInteraction();
  private readonly cantinaShop = new CantinaShopUI();
  private readonly seatController = new SeatController();
  private readonly npcs: NPCManager;
  private readonly transitionFade: HTMLDivElement = document.createElement('div');
  private activeRooftopId: string | null = null;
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
  private transitioning = false;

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
    this.perfOverlay = new PerfOverlay(overlayRoot);
    this.controlsHint = null; // Replaced by Player HUD + Settings menu
    this.playerNeeds = new PlayerNeeds();
    this.playerHud = new PlayerHud(overlayRoot);
    this.gameSettings = loadGameSettings();
    this.nightLights = new NightLights(createPrendaNightLights());
    this.sceneManager.scene.add(this.nightLights.group);
    this.streetLamps = new StreetLamps(createPrendaStreetLamps());
    this.sceneManager.scene.add(this.streetLamps.group);
    this.mobileControls = new MobileControls(overlayRoot, this.player.input, this.cameraController);
    this.settingsMenu = new SettingsMenu(overlayRoot, {
      initial: this.gameSettings,
      onChange: (next) => this.applyGameSettings(next),
    });
    this.applyGameSettings(this.gameSettings);
    const unlockAudio = () => { this.ensureAudio(); window.removeEventListener('pointerdown', unlockAudio); window.removeEventListener('keydown', unlockAudio); };
    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !this.settingsMenu.getOpen() && !this.map.isOpen && !this.wardrobe.isOpen() && !this.cantinaShop.isOpen() && !this.transitioning) {
        this.settingsMenu.open();
      }
    });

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
      buildings: WORLD_DATA.buildings.map((b) => ({
        id: b.id,
        x: b.center.x,
        z: b.center.z,
        width: b.width,
        depth: b.depth,
        facing: b.facing,
        kind: b.kind,
        provenance: b.provenance,
        accessClass: getBuildingAccessClass(BUILDING_ACCESS_CATALOG, b.id),
      })),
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
        { label: 'Lote Sujo (terreno vazio)', color: '#c47a5a' },
        { label: 'Banga Somu (zona)', color: '#b47846' },
        { label: `◆ ${BUILDING_ACCESS_LABEL['interior-access']}`, color: BUILDING_ACCESS_COLOR['interior-access'] },
        { label: `▲ ${BUILDING_ACCESS_LABEL['rooftop-access']} (Lote 11)`, color: BUILDING_ACCESS_COLOR['rooftop-access'] },
        { label: `★ ${BUILDING_ACCESS_LABEL.landmark}`, color: BUILDING_ACCESS_COLOR.landmark },
      ],
      accessEntries: BUILDING_ACCESS_CATALOG.entries,
    };

    this.map = new MapController(overlayRoot, this.mapWorld, {
      onDestinationSelected: (point, label) => {
        // The map is a modal: ignore destinations while inside an interior,
        // seated, or on an elevated surface (no 2D vertical routing).
        if (this.interiorController.isInside() || this.seatController.isSeated() || this.activeRooftopId) {
          return;
        }
        this.navigation.setDestination(
          point,
          { x: this.player.movement.position.x, z: this.player.movement.position.z },
          label,
        );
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
    this.navHud = new NavigationHud(overlayRoot, () => {
      this.navigation.cancel();
    });
    this.wardrobe = new WardrobeUI(overlayRoot);
    this.buildingIndicators = new BuildingIndicators(
      BUILDING_ACCESS_CATALOG.entries,
      overlayRoot,
      this.sceneManager.scene,
    );
    this.interaction = new InteractionController();
    this.interaction.setPoints([this.playerHomeInteraction, this.supermarketInteraction, this.cantinaInteraction, this.privateHouseInteraction]);

    this.vehicles = new VehicleManager();
    this.vehicleHud = new VehicleHud(overlayRoot);
    const car = this.vehicles.spawnDefault(this.world.collision.groundY);
    this.world.root.add(car.model.group);
    // static collider while parked (moved off-map while driving)
    (this as any)._vehicleCollider = { id: 'vehicle-car-1', minX: car.physics.pose.x - 1.1, maxX: car.physics.pose.x + 1.1, minZ: car.physics.pose.z - 2.1, maxZ: car.physics.pose.z + 2.1 };
    this.world.collision.addBox((this as any)._vehicleCollider);
    const seatPoints = buildSeatPoints(WORLD_DATA.benches, (x, z) =>
      this.world.collision.groundHeightAt(x, z),
    );
    this.seatController.setPoints(seatPoints);
    this.npcs = new NPCManager({
      parent: this.world.root,
      world: this.world.collision,
      grid: navGrid,
      seatRegistry: this.seatController.getRegistry(),
      seats: seatPoints,
    });
    this.interiorController = new InteriorController();
    this.interiorController.register(PLAYER_HOME_INTERIOR);
    this.interiorController.register(SUPERMARKET_INTERIOR);
    this.interiorController.register(CANTINA_INTERIOR);

    this.quality = getQualitySettings(config.quality);
    this.applyQualitySettings(this.quality);

    this.keyHandler = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) {
        return;
      }
      if (event.code === 'F4') {
        event.preventDefault();
        this.perfOverlay.toggle();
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
      this.render(deltaSeconds);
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

  private applyGameSettings(next: GameSettingsState): void {
    this.gameSettings = { ...next };
    saveGameSettings(this.gameSettings);
    // Brightness/luminosity (real visual effect)
    this.sceneManager.renderer.toneMappingExposure = this.gameSettings.brightness;
    // Quality
    this.sceneManager.applyQuality(this.gameSettings.quality);
    // Camera sensitivity
    this.cameraController.setSensitivity(this.gameSettings.cameraSensitivity);
    // Key bindings
    this.player.input.setBindings(this.gameSettings.keyBindings);
    // FPS overlay visibility if present
    if (this.perfOverlay) this.perfOverlay.setVisible(this.gameSettings.showFps);
    // Audio master gain (real, even if no sources yet; avoids decorative control)
    this.applyAudioSettings();
  }

  private ensureAudio(): void {
    const w = window as any;
    if (w.__angolaAudio?.ctx) { this.applyAudioSettings(); return; }
    const Ctx = (window.AudioContext || (window as any).webkitAudioContext);
    if (!Ctx) return;
    const ctx: AudioContext = new Ctx();
    const master = ctx.createGain();
    const ambient = ctx.createGain();
    const music = ctx.createGain();
    const sfx = ctx.createGain();
    ambient.connect(master); music.connect(master); sfx.connect(master); master.connect(ctx.destination);
    // Low ambient hum so volume controls have immediate real effect.
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i++) { last = (last + (Math.random() * 2 - 1)) * 0.98; data[i] = last * 0.25; }
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
    src.connect(lp); lp.connect(ambient); src.start();
    w.__angolaAudio = { ctx, master, ambient, music, sfx };
    this.applyAudioSettings();
  }

  private updateNightApproaches(dt: number, playerPos: { x: number; z: number }): void {
    this.nightApproachCooldown -= dt;
    if (this.nightApproachCooldown > 0) return;
    const tod = this.sceneManager.lighting.getTimeOfDay();
    if (tod !== 'night' && tod !== 'dusk') return;
    const near = (this.npcs as any).registry?.list?.() ?? [];
    for (const npc of near) {
      if (!npc.isActive?.() || !npc.id?.includes('noite')) continue;
      const p = npc.getPosition();
      const d = Math.hypot(p.x - playerPos.x, p.z - playerPos.z);
      if (d > 4.5) continue;

      const hostile = npc.id === 'npc-noite-5' || npc.id === 'npc-noite-6';
      const line = hostile
        ? (npc.id === 'npc-noite-5' ? 'Nando: "Ei, mano... para aí um pouco."' : 'Tino: "Tás a andar muito sozinho aqui, kota."')
        : (npc.id === 'npc-noite-1' ? 'Késia: "Boa noite, mô pai. Tá tudo bem?"' : npc.id === 'npc-noite-2' ? 'Marta: "Boa noite. Vais passar por aqui?"' : 'Alguém te observa na rua.');
      this.showTransientPrompt(line, 2600);
      this.nightApproachCooldown = 18 + Math.random() * 10;
      // simple hostile consequence: small energy/health pressure and push-away feel by prompt only
      if (hostile && d < 2.8) {
        this.playerNeeds.update(30, { running: false, resting: false, moving: false });
        this.showTransientPrompt('Sentiste perigo no beco. Afasta-te para uma zona mais iluminada.', 2600);
        this.nightApproachCooldown = 25;
      }
      return;
    }
  }

  private updateWindowLights(nightFactor: number): void {
    try {
      const lit = this.world.materials.get('glass-night' as any);
      const off = this.world.materials.get('glass-off' as any);
      if (lit) { lit.emissiveIntensity = 0.02 + nightFactor * 1.25; }
      if (off) { off.emissiveIntensity = 0.02 + nightFactor * 0.06; }
    } catch { /* ignore */ }
  }

  private applyAudioSettings(): void {
    const g = (window as any).__angolaAudio as { ctx?: AudioContext; master?: GainNode; ambient?: GainNode; sfx?: GainNode; music?: GainNode } | undefined;
    if (!g?.master) return;
    const master = this.gameSettings.masterVolume;
    g.master.gain.value = master;
    if (g.music) g.music.gain.value = master * this.gameSettings.musicVolume;
    if (g.sfx) g.sfx.gain.value = master * this.gameSettings.sfxVolume;
    if (g.ambient) g.ambient.gain.value = master * this.gameSettings.ambientVolume;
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
    this.perfOverlay.dispose();
    this.controlsHint?.dispose();
    this.playerHud.dispose();
    this.nightLights.dispose();
    this.streetLamps.dispose();
    this.mobileControls.dispose();
    this.settingsMenu.dispose();
    this.cantinaShop.dispose();
    this.buildingIndicators.dispose();
    this.map.dispose();
    this.interactionPrompt.dispose();
    this.navHud.dispose();
    this.wardrobe.dispose();
    this.interiorController.dispose(this.sceneManager.scene);
    this.npcs.dispose();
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
      seated: this.seatController.isSeated(),
      player: this.player.getDebugState(),
      camera: {
        yaw: this.cameraController.yaw,
        pitch: this.cameraController.pitch,
        mode: this.cameraController.getMode(),
        position: { x: camPos.x, y: camPos.y, z: camPos.z },
        occluded: this.cameraController.isOccluded,
        panoramic: this.cameraController.isSeatedView(),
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
      npcs: (() => {
        const n = this.npcs.getDebugState({ x: this.player.movement.position.x, z: this.player.movement.position.z });
        return { total: n.total, active: n.active, sleeping: n.sleeping };
      })(),
      interior: this.interiorController.getActiveId(),
      timeOfDay: this.sceneManager.lighting.getTimeOfDay(),
    };
  }

  private applyQualitySettings(quality: GraphicsQuality): void {
    this.world.materials.setAnisotropy(quality.anisotropy);
  }

  private syncVehicleCollider(): void {
    const col = (this as any)._vehicleCollider;
    const car = this.vehicles.vehicles[0];
    if (!col || !car) return;
    if (this.drivingVehicle) {
      col.minX = 9999; col.maxX = 10000; col.minZ = 9999; col.maxZ = 10000;
      return;
    }
    const p = car.physics.pose;
    const hw = car.config.width * 0.55;
    const hl = car.config.length * 0.55;
    // axis-aligned footprint approximation based on facing
    const facingZ = Math.abs(Math.cos(p.yaw)) > Math.abs(Math.sin(p.yaw));
    const ax = facingZ ? hw : hl;
    const az = facingZ ? hl : hw;
    col.minX = p.x - ax;
    col.maxX = p.x + ax;
    col.minZ = p.z - az;
    col.maxZ = p.z + az;
  }

  private getVehicleInput() {
    const axes = this.player.input.getAxes();
    // Space (jump binding) acts as handbrake while driving.
    const handbrake = !!(this.player.input.getState() as any).isActionPressed?.('jump');
    // W/forward -> throttle, S/backward -> brake/reverse, A/D steer
    return {
      throttle: axes.z, // forward positive in player input means W pressed
      steer: -axes.x,   // A negative => left turn; matches yaw convention
      brake: false,
      handbrake,
    };
  }

  private updateDriving(deltaSeconds: number): void {
    const car = this.drivingVehicle;
    if (!car) return;
    // consume jump to avoid queued jump leaking after exit
    this.player.input.consumeJump();
    const input = this.getVehicleInput();
    this.vehicles.update(deltaSeconds, input, this.world.collision);
    this.syncVehicleCollider();
    this.vehicleHud.update(car);

    // camera follow
    const p = car.physics.pose;
    const mode = this.vehicleCameraMode;
    if (mode === 'first') {
      const eyeX = p.x + Math.sin(p.yaw) * 0.4;
      const eyeZ = p.z + Math.cos(p.yaw) * 0.4;
      const eyeY = p.y + 1.25;
      this.sceneManager.camera.position.set(eyeX, eyeY, eyeZ);
      this.sceneManager.camera.lookAt(eyeX + Math.sin(p.yaw) * 10, eyeY - 0.2, eyeZ + Math.cos(p.yaw) * 10);
    } else {
      const dist = 7.5;
      const height = 3.2;
      const behindX = p.x - Math.sin(p.yaw) * dist;
      const behindZ = p.z - Math.cos(p.yaw) * dist;
      const targetY = p.y + height;
      const lerp = 1 - Math.exp(-4 * deltaSeconds);
      const desiredPos = { x: behindX, y: targetY, z: behindZ };
      const lookTarget = { x: p.x + Math.sin(p.yaw) * 2.0, y: p.y + 1.0, z: p.z + Math.cos(p.yaw) * 2.0 };
      const occ = resolveCameraOcclusion(lookTarget, desiredPos, this.world.collision.cameraColliders, { padding: 0.35, margin: 0.2 });
      const camPos = occ.hit ? occ.position : desiredPos;
      this.vehicleCameraPos.x += (camPos.x - this.vehicleCameraPos.x) * lerp;
      this.vehicleCameraPos.y += (camPos.y - this.vehicleCameraPos.y) * lerp;
      this.vehicleCameraPos.z += (camPos.z - this.vehicleCameraPos.z) * lerp;
      this.vehicleCameraLook.x += (lookTarget.x - this.vehicleCameraLook.x) * lerp;
      this.vehicleCameraLook.y += (lookTarget.y - this.vehicleCameraLook.y) * lerp;
      this.vehicleCameraLook.z += (lookTarget.z - this.vehicleCameraLook.z) * lerp;
      this.sceneManager.camera.position.set(this.vehicleCameraPos.x, this.vehicleCameraPos.y, this.vehicleCameraPos.z);
      this.sceneManager.camera.lookAt(this.vehicleCameraLook.x, this.vehicleCameraLook.y, this.vehicleCameraLook.z);
    }

    // update player logical position to car (so minimap/NPC proximity makes sense)
    this.player.movement.position.x = p.x;
    this.player.movement.position.y = p.y;
    this.player.movement.position.z = p.z;
  }

  private tryEnterVehicle(): boolean {
    const pos = this.player.movement.position;
    const car = this.vehicles.tryEnter({ x: pos.x, z: pos.z });
    if (!car) return false;
    this.drivingVehicle = car;
    this.player.view.object3D.visible = false;
    this.vehicleCameraPos = { x: car.physics.pose.x - Math.sin(car.physics.pose.yaw) * 7.5, y: car.physics.pose.y + 3.2, z: car.physics.pose.z - Math.cos(car.physics.pose.yaw) * 7.5 };
    this.vehicleCameraLook = { x: car.physics.pose.x, y: car.physics.pose.y + 1, z: car.physics.pose.z };
    this.syncVehicleCollider();
    this.vehicleHud.update(car);
    return true;
  }

  private tryExitVehicle(): boolean {
    if (!this.drivingVehicle) return false;
    if (this.drivingVehicle.isMoving()) {
      this.interactionPrompt.show('Para o carro antes de sair.', false);
      window.setTimeout(() => { if (this.drivingVehicle) this.vehicleHud.update(this.drivingVehicle); }, 900);
      return true;
    }
    const exit = this.vehicles.exit(this.world.collision);
    if (!exit) return false;
    this.drivingVehicle = null;
    this.player.movement.position.x = exit.x;
    this.player.movement.position.y = exit.y;
    this.player.movement.position.z = exit.z;
    this.player.movement.velocity.x = 0; this.player.movement.velocity.y = 0; this.player.movement.velocity.z = 0;
    this.player.movement.facingYaw = exit.yaw;
    this.player.view.object3D.visible = true;
    this.player.view.setTransform(exit.x, exit.y, exit.z, exit.yaw, exit.y);
    this.cameraController.snapTarget();
    this.syncVehicleCollider();
    this.vehicleHud.show(false);
    return true;
  }

  private update(deltaSeconds: number): void {
    this.updatePerfOverlay(deltaSeconds);
    const modalOpen = this.map.isOpen || this.wardrobe.isOpen() || this.cantinaShop.isOpen() || this.settingsMenu.getOpen();
    this.playerHud.setVisible(!this.map.isOpen);
    this.map.setMinimapVisible(!this.map.isOpen);
    this.cameraController.setEnabled(!modalOpen && !this.drivingVehicle);
    // Modal UI (map, wardrobe) captures the keyboard: E/V are ignored while open.
    if (!modalOpen) {
      if (this.drivingVehicle) {
        if (this.player.input.consumeViewToggle()) {
          this.vehicleCameraMode = this.vehicleCameraMode === 'third' ? 'first' : 'third';
        }
        if (this.player.input.consumeInteract() && !this.transitioning) {
          this.tryExitVehicle();
        }
      } else if (this.seatController.isSeated()) {
        // Seated is its own gameplay state: movement/running/jumping and view
        // toggles are discarded; the only gameplay action is standing up (E).
        this.player.input.consumeViewToggle();
        this.player.input.consumeJump();
        if (this.player.input.consumeInteract() && !this.transitioning) {
          this.handleInteract();
        }
      } else {
        if (this.player.input.consumeViewToggle()) {
          this.toggleCameraMode();
        }
        if (this.player.input.consumeInteract() && !this.transitioning) {
          this.handleInteract();
        }
      }
    }
    const seated = this.seatController.isSeated();

    if (this.drivingVehicle) {
      if (!modalOpen) this.updateDriving(deltaSeconds);
      else this.vehicleHud.update(this.drivingVehicle);
    } else if (!seated) {
      this.player.update(deltaSeconds, this.cameraController.yaw);
    } else {
      // Seated: the player physics/controller is not advanced at all (no
      // WASD/arrows/run/jump, no involuntary sliding off the bench). Only the
      // seated pose and transform are kept in sync with the seat anchor.
      this.player.animation.setForcedState('seated');
      const sp = this.player.movement.position;
      this.player.view.setTransform(
        sp.x,
        sp.y,
        sp.z,
        this.player.movement.facingYaw,
        this.player.movement.groundHeight,
      );
      this.player.animation.update(deltaSeconds, { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 });
    }
    const pos = this.player.movement.position;
    const inside = this.interiorController.isInside();
    const moving = this.player.movement.horizontalSpeed > 0.2;
    const running = moving && this.player.input.isRunning();
    const resting = seated || inside;
    this.playerNeeds.update(deltaSeconds, { running, resting, moving });
    this.sceneManager.lighting.tick(deltaSeconds, 1.25); // 30min real = 24h jogo (75s por hora de jogo)
    const nightFactor = this.sceneManager.lighting.getNightFactor();
    this.nightLights.setNightFactor(nightFactor);
    this.streetLamps.setNightFactor(nightFactor);
    this.updateWindowLights(nightFactor);
    const hour = this.sceneManager.lighting.getHour();
    const totalMinutes = Math.floor(((hour % 24) + 24) % 24 * 60);
    const hh = String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0');
    const mm = String(totalMinutes % 60).padStart(2, '0');
    const weatherLabel = hour >= 6 && hour < 10 ? 'Manhã fresca' : hour >= 10 && hour < 16 ? 'Sol quente' : hour >= 16 && hour < 18 ? 'Tarde seca' : hour >= 18 && hour < 19 ? 'Entardecer' : 'Noite calma';
    this.playerHud.update(this.playerNeeds.getState(), {
      timeLabel: hh + ':' + mm,
      weatherLabel,
      locationLabel: inside ? (this.interiorController.getActive()?.definition.name ?? 'Interior') : 'Prenda, Luanda',
    });
    this.npcs.update(deltaSeconds, { x: pos.x, z: pos.z }, { paused: inside, timeOfDay: this.sceneManager.lighting.getTimeOfDay() });
    this.updateNightApproaches(deltaSeconds, pos);

    // Interior exit/furniture prompts vs. world prompts and navigation.
    if (inside) {
      this.updateInteriorInteraction();
    } else {
      if (seated || this.activeRooftopId) {
        this.navigation.cancel();
      } else {
        this.navigation.update({ x: pos.x, z: pos.z });
      }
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
    const elevated = !inside && this.activeRooftopId !== null;
    this.map.update({
      playerX: mapPosition.x,
      playerZ: mapPosition.z,
      playerYaw: this.player.movement.facingYaw,
      destination: inside ? null : nav.destination,
      route: inside ? [] : nav.route,
      status: inside ? 'idle' : nav.status,
      interiorName: activeInterior ? activeInterior.definition.name : null,
      elevated,
      remainingDistance: nav.remainingDistance,
      destinationLabel: nav.destinationLabel,
      adjusted: nav.adjusted,
    });

    // Discreet navigation HUD (hidden while the map modal is open or in interior).
    const navTarget = inside ? null : pickNavigationTarget(nav.route, nav.destination);
    const bearing = navTarget && nav.status === 'active'
      ? navigationBearing(pos.x, pos.z, navTarget, this.cameraController.yaw)
      : null;
    const showHud = !this.map.isOpen && !inside && nav.status !== 'idle' && nav.destination !== null;
    this.navHud.update({
      visible: showHud,
      status: nav.status,
      destinationLabel: nav.destinationLabel,
      remainingDistance: nav.remainingDistance,
      bearing,
      elevated,
      insideInterior: inside,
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
      if (!this.drivingVehicle) this.cameraController.update(deltaSeconds, this.player.movement.position, {
        playerFacingYaw: this.player.movement.facingYaw,
        isMoving,
        isMovingForward,
        indoor: inside,
        firstPersonEyeHeight: 1.55,
      });
    }
    // World accessibility indicators: throttled inside (10 Hz), forced only
    // when the context changes (interior/map/camera mode/seated).
    const indicatorContext = `${inside ? 'in' : 'out'}|${this.map.isOpen ? 'map' : ''}|${this.cameraController.getMode()}|${this.seatController.isSeated() ? 'sit' : ''}`;
    if (indicatorContext !== this.indicatorContextKey) {
      this.indicatorContextKey = indicatorContext;
      this.buildingIndicators.forceUpdate(camera, { inInterior: inside || this.map.isOpen });
    } else {
      this.buildingIndicators.update(deltaSeconds, camera, { inInterior: inside || this.map.isOpen });
    }
    this.sceneManager.lighting.update(camera.position);
    this.fpsMonitor?.update(deltaSeconds);
  }

  /** Re-enables input/camera only when no modal UI is currently capturing them. */
  private refreshInputState(): void {
    const modalOpen = this.map.isOpen || this.wardrobe.isOpen() || this.cantinaShop.isOpen();
    this.player.input.setEnabled(!modalOpen);
    this.cameraController.setEnabled(!modalOpen);
  }

  private toggleCameraMode(): void {
    // While seated the panoramic camera is an independent state: V is ignored
    // until the player stands up.
    if (this.seatController.isSeated()) {
      return;
    }
    const mode = this.cameraController.toggleMode();
    this.player.view.object3D.visible = mode !== 'first';
    this.cameraController.snapTarget();
  }

  /** Seats the player on a bench: anchored transform, seated pose, panoramic camera. */
  private sitOnSeat(seat: SeatPoint): void {
    this.navigation.cancel();
    this.clearPromptTimer();
    this.player.input.consumeJump();
    const seatY = typeof seat.y === 'number'
      ? seat.y
      : this.world.collision.groundHeightAt(seat.x, seat.z);
    this.player.movement.teleport({
      x: seat.x,
      y: seatY,
      z: seat.z,
      facingYaw: seat.yaw,
    });
    this.player.animation.setForcedState('seated');
    const sp = this.player.movement.position;
    this.player.view.setTransform(
      sp.x,
      sp.y,
      sp.z,
      this.player.movement.facingYaw,
      this.player.movement.groundHeight,
    );
    this.player.animation.update(0, { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 });
    // The seated character must be visible even if the player was in first person.
    this.player.view.object3D.visible = true;
    this.cameraController.enterSeatedView({
      x: seat.x,
      y: seatY,
      z: seat.z,
      facingYaw: seat.yaw,
    });
    this.interactionPrompt.show('E — Levantar', true);
  }

  /**
   * Stands the player up: restores the normal transform/pose/animation state
   * and hand controls immediately, and smoothly blends the camera back.
   */
  private standFromSeat(seat: SeatPoint): void {
    this.clearPromptTimer();
    const standY = typeof seat.standY === 'number'
      ? seat.standY
      : this.world.collision.groundHeightAt(seat.standX, seat.standZ);
    this.player.movement.teleport({
      x: seat.standX,
      y: standY,
      z: seat.standZ,
      facingYaw: seat.standYaw,
    });
    // Clear the forced pose and stale landing history, then immediately apply
    // the normal resting pose so no residual seated rotation/offset remains.
    this.player.animation.setForcedState(null);
    const sp = this.player.movement.position;
    this.player.view.setTransform(
      sp.x,
      sp.y,
      sp.z,
      this.player.movement.facingYaw,
      this.player.movement.groundHeight,
    );
    this.player.animation.update(0, { grounded: true, verticalVelocity: 0, horizontalSpeed: 0 });
    this.cameraController.leaveSeatedView();
    this.player.view.object3D.visible = this.cameraController.getMode() !== 'first';
    this.interactionPrompt.hide();
  }

  private updateWorldInteractionPrompt(): void {
    const pos = this.player.movement.position;
    if (this.seatController.isSeated()) {
      this.interactionPrompt.show('E — Levantar', true);
      return;
    }
    // Rooftop prompts (world-integrated)
    if (this.activeRooftopId === LOTE11_ROOFTOP.id) {
      const d = Math.hypot(pos.x - LOTE11_ROOFTOP.roof.x, pos.z - LOTE11_ROOFTOP.roof.z);
      if (d <= LOTE11_ROOFTOP.radius) {
        this.interactionPrompt.show('E — Descer', true);
        return;
      }
    } else {
      const dUp = Math.hypot(pos.x - LOTE11_ROOFTOP.stairX, pos.z - LOTE11_ROOFTOP.stairZ);
      if (dUp <= LOTE11_ROOFTOP.radius) {
        this.interactionPrompt.show('E — Subir ao terraço (Lote 11)', true);
        return;
      }
    }

    const state = this.interaction.update(pos.x, pos.z);
    if (state.prompt) {
      this.interactionPrompt.show(state.prompt.text, state.prompt.allowed, state.prompt.reason);
      return;
    }
    const seat = this.seatController.getPrompt(pos.x, pos.z);
    if (seat) {
      this.interactionPrompt.show(seat.text, seat.canSit, seat.reason);
      return;
    }
    if (this.drivingVehicle) {
      this.interactionPrompt.show(this.drivingVehicle.isMoving() ? 'Para o carro para sair (E)' : 'E - Sair do carro', !this.drivingVehicle.isMoving());
      return;
    }
    const nearCar = this.vehicles.getNearest({ x: pos.x, z: pos.z });
    if (nearCar && nearCar.distance < 2.4) {
      this.interactionPrompt.show('E - Entrar no carro', true);
      return;
    }
    const npc = this.npcs.getNearest(pos.x, pos.z, 1.8);
    if (npc) {
      this.interactionPrompt.show(`E - Falar com ${npc.def.name}`, true);
      return;
    }
    this.interactionPrompt.hide();
  }

  private updateInteriorInteraction(): void {
    const active = this.interiorController.getActive();
    if (!active) {
      this.interactionPrompt.hide();
      return;
    }
    const pos = this.player.movement.position;
    const nearest = findNearestInteriorInteraction(active.definition, pos.x, pos.z);
    if (nearest) {
      // An actionable interaction takes precedence over transient feedback.
      if (this.promptTimer !== null) {
        this.clearPromptTimer();
      }
      this.interactionPrompt.show(nearest.prompt, true);
    } else if (this.promptTimer !== null) {
      // Transient feedback (rest/info) owns the prompt while it is visible.
      return;
    } else {
      this.interactionPrompt.hide();
    }
  }

  private handleInteract(): void {
    if (this.transitioning) return;
    if (this.interiorController.isInside()) {
      this.handleInteriorInteract();
      return;
    }
    // Seated is a self-contained state: E always stands up and never triggers
    // nearby rooftop/building/bench interactions that could interrupt it.
    if (this.seatController.isSeated()) {
      const stood = this.seatController.tryToggle(0, 0);
      if (stood?.kind === 'stood') {
        this.standFromSeat(stood.seat);
      }
      return;
    }
    const pos = this.player.movement.position;

    // Vehicle
    if (!this.drivingVehicle) {
      const near = this.vehicles.getNearest({ x: pos.x, z: pos.z });
      if (near && near.distance < 2.4) {
        if (this.tryEnterVehicle()) return;
      }
    }

    // Rooftop (world-integrated elevated surface)
    if (this.activeRooftopId === LOTE11_ROOFTOP.id) {
      const d = Math.hypot(pos.x - LOTE11_ROOFTOP.roof.x, pos.z - LOTE11_ROOFTOP.roof.z);
      if (d <= LOTE11_ROOFTOP.radius) {
        this.exitRooftop();
        return;
      }
    } else {
      const dUp = Math.hypot(pos.x - LOTE11_ROOFTOP.stairX, pos.z - LOTE11_ROOFTOP.stairZ);
      if (dUp <= LOTE11_ROOFTOP.radius) {
        this.enterRooftop();
        return;
      }
    }

    // Benches (world seating)
    const seatAction = this.seatController.tryToggle(pos.x, pos.z);
    if (seatAction) {
      if (seatAction.kind === 'sat') {
        this.sitOnSeat(seatAction.seat);
      } else if (seatAction.kind === 'stood') {
        this.standFromSeat(seatAction.seat);
      } else {
        this.showTransientPrompt(seatAction.reason ?? 'Banco ocupado.', 1800);
      }
      return;
    }
    const result = this.interaction.tryInteract(pos.x, pos.z);
    if (result) {
      if (result.kind === 'denied') {
        this.interactionPrompt.show(`E — ${result.point.label}`, false, result.reason);
        return;
      }
      if (result.kind === 'enter') {
        this.enterInterior(result.point.interiorId, result.point.exitTarget);
      }
      return;
    }

    const npc = this.npcs.getNearest(pos.x, pos.z, 1.8);
    if (npc) {
      this.talkToNpc(npc.id);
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
        // Rest recovers needs and advances time.
        this.playerNeeds.restBoost(35);
        this.playerNeeds.eat(8);
        this.playerNeeds.drink(10);
        this.sceneManager.lighting.setHour(this.sceneManager.lighting.getHour() + 6);
        const hour = Math.floor(this.sceneManager.lighting.getHour()) % 24;
        this.showTransientPrompt(
          `Descansaste. Energia recuperada. Hora: ${String(hour).padStart(2,'0')}:00.`,
          nearest.durationMs ?? 2200,
        );
        break;
      }
      case 'shop':
        this.cantinaShop.open(undefined, (items) => {
          for (const item of items) {
            if (item.id === 'agua' || item.id === 'refri') this.playerNeeds.drink(18 * item.qty);
            if (item.id === 'pao' || item.id === 'sandes' || item.id === 'bolacha') this.playerNeeds.eat(16 * item.qty);
          }
          this.showTransientPrompt('Consumiste o que compraste na cantina.', 1800);
        });
        break;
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
    if (this.interiorController.isInside() || this.transitioning) return;
    this.transitioning = true;
    void this.fadeTransition(() => {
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
    }).finally(() => { this.transitioning = false; });
  }

  private exitInterior(): void {
    const session = this.interiorSession;
    if (!session || this.transitioning) return;
    this.transitioning = true;
    void this.fadeTransition(() => {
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
    }).finally(() => { this.transitioning = false; });
  }

  private enterRooftop(): void {
    if (this.transitioning || this.activeRooftopId) return;
    this.transitioning = true;
    void this.fadeTransition(() => {
      this.navigation.cancel();
      this.activeRooftopId = LOTE11_ROOFTOP.id;
      const r = LOTE11_ROOFTOP.roof;
      this.player.movement.teleport({ x: r.x, y: r.y, z: r.z, facingYaw: r.yaw });
      this.cameraController.yaw = wrapAngle(r.yaw - Math.PI);
      this.cameraController.snapTarget();
      this.clearPromptTimer();
      this.interactionPrompt.hide();
    }).finally(() => { this.transitioning = false; });
  }

  private exitRooftop(): void {
    if (this.transitioning || !this.activeRooftopId) return;
    this.transitioning = true;
    void this.fadeTransition(() => {
      this.activeRooftopId = null;
      const g = LOTE11_ROOFTOP.ground;
      this.player.movement.teleport({ x: g.x, y: 0, z: g.z, facingYaw: g.yaw });
      this.cameraController.yaw = wrapAngle(g.yaw - Math.PI);
      this.cameraController.snapTarget();
      this.clearPromptTimer();
      this.interactionPrompt.hide();
    }).finally(() => { this.transitioning = false; });
  }

  private async fadeTransition(action: () => void): Promise<void> {
    this.transitionFade.style.opacity = '1';
    await new Promise<void>((r) => window.setTimeout(r, 160));
    action();
    await new Promise<void>((r) => window.setTimeout(r, 60));
    this.transitionFade.style.opacity = '0';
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

  private talkToNpc(npcId: string): void {
    const npc = this.npcs.registry.get(npcId);
    if (!npc) return;
    const def = npc.def;
    const role = def.role ?? 'resident';
    const linesByRole: Record<string, string[]> = {
      vendor: ['Bom dia! Dá uma volta, temos coisa boa aqui.', 'Está tudo fresco hoje, mano.', 'Passa sempre, a banca está aqui.'],
      customer: ['Estou só a ver o preço primeiro.', 'Hoje o bairro está cheio, né?', 'Já já vou resolver o que vim fazer.'],
      worker: ['Estou a tratar de umas coisas, mas está tudo bem.', 'Dia de trabalho, mas vamos andando.', 'Mais logo passo na cantina.'],
      student: ['Estou a caminho, mas o bairro está fixe hoje.', 'Depois das aulas passo aqui no largo.', 'Tá-se bem aqui no Prenda.'],
      elder: ['Boa tarde, meu filho. O Prenda continua vivo.', 'Já vi muita coisa aqui neste bairro.', 'Vai com calma, menino.'],
      visitor: ['Estou a conhecer melhor esta zona.', 'O bairro tem muita vida.', 'Estou só de passagem, mas gosto daqui.'],
      resident: ['Está-se bem, vizinho.', 'Aqui no Prenda a gente conhece-se.', 'Mais tarde nos vemos por aí.'],
    };
    const lines = linesByRole[role] ?? linesByRole.resident;
    const familiar = this.npcs.isFamiliar('player', npcId);
    this.npcs.markFamiliarPublic('player', npcId);
    const greet = familiar ? ['Boa te ver de novo!', 'Epa, já nos cruzamos por aqui.', 'Como estás, mano?'] : [];
    const pool = [...greet, ...lines];
    const pick = pool[Math.floor(Math.abs((Date.now() / 1000) | 0) % pool.length)] ?? lines[0];
    const pos = this.player.movement.position;
    npc.beginTalking('player', 2.5, pos.x, pos.z);
    this.showTransientPrompt(`${def.name}: ${pick}`, 2600);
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

  private updatePerfOverlay(deltaSeconds: number): void {
    const info = this.sceneManager.renderer.info;
    this.perfOverlay.update(deltaSeconds, {
      drawCalls: info.render.calls,
      triangles: info.render.triangles,
      geometries: info.memory.geometries,
      textures: info.memory.textures,
      meshes: this.world.stats.meshCount,
      quality: this.quality.label,
    });
  }

  private render(deltaSeconds: number): void {
    this.sceneManager.render(deltaSeconds);
  }
}

