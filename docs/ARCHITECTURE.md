# Architecture — ANGOLA LIFE

## Princípios
- Separação de responsabilidades (core / player / world / physics / environment / data / interface).
- Lógica de jogo independente de rendering/UI (`PlayerMovement`, `InputState`, `WorldCoordinates`, `RoadLayout`, `CameraCollision` não dependem de DOM; os dois primeiros também não dependem de Three.js).
- Contratos estáveis para permitir substituir implementações (ex.: Rapier no futuro) sem reescrever o movimento.
- Dados declarativos: o bairro é descrito em `src/data/world/bairro-nova-esperanca.ts`; os sistemas constroem a geometria a partir desses dados.
- Arquitetura preparada para crescer: `WorldBuilder` monta um distrito a partir de um `WorldData`; novos bairros/zonas podem ser adicionados como novos módulos de dados e um registo de zonas, sem alterar o motor.
- Evolução incremental, sem acoplamento desnecessário; otimização desde o início (hardware modesto).

## Mapa de módulos (estado atual — Stage 3)

### `src/core/`
- `GameConfiguration.ts`: configuração central — identidade (`0.3.0`), `maxDeltaSeconds`, `maxPixelRatio`, câmara (FOV 60, `far 560`), `quality` (default `medium`), `lighting`, `world` (`groundY 0`, `halfExtent 60`, `sidewalkHeight`/`plazaHeight` 0,14), `showControlsHint`.
- `GameLoop.ts`: loop RAF com `deltaSeconds` limitado (`maxDeltaSeconds`).
- `SceneManager.ts`: cria/possui `WebGLRenderer`, `Scene`, `PerspectiveCamera` e `LightingSystem`; aplica presets gráficos (`applyQuality`: pixel ratio `min(devicePixelRatio, quality.pixelRatio)`, sombras, tamanho do mapa de sombras, tipo, anisotropia, atualização de materiais); trata resize; faz dispose de recursos.
- `Game.ts`: orquestra WebGL check, `SceneManager`, `WorldBuilder` (bairro), `StaticCollisionWorld` + `PlayerMovement`, `PlayerInput`, `Player`, `PlayerController`, `CameraController` (com ocultadores do mundo), `FpsMonitor`, `ControlsHint`, projeção de sombra do jogador, loop, `setQuality`, `teleportPlayer`, `setCameraLook` e câmara de inspeção (dev). `getDebugState()` devolve `version`, `quality`, `player`, `camera` (inclui `occluded`), `fps`, `world` (estatísticas) e `render` (`renderer.info`).

### `src/data/world/`
- `bairro-nova-esperanca.ts`: fonte de verdade do Bairro Nova Esperança — `NEIGHBORHOOD`, `PLAYER_START`, `ROADS`, `BUILDINGS` (11), `PROPERTY_WALLS`, `KIOSK`, `PLAZA`, `BENCHES`, `PLANTERS`, `BOLLARDS`, `MARKET_STALLS`, `LAMPS`, `UTILITY_POLES`/`CABLE_SPANS`, `CONTAINERS`, `MANHOLES`, `TREES` (37), `SHRUBS` (19) e `WORLD_DATA`.

### `src/world/`
- `WorldCoordinates.ts`: helpers puros de geometria e orientação — `Rect`, `facingToYaw`, `footprintFor`, `rectsOverlap`, interseção de retângulos, distância ponto-retângulo, etc.
- `WorldConfiguration.ts`: `DISTRICT_HALF_EXTENT = 60`, `SIDEWALK_HEIGHT = 0.14`, `DEFAULT_QUALITY_LEVEL = 'medium'`, `QUALITY_PRESETS` (low/medium/high), `parseQualityLevel`, `qualityFromDigit`, `isQualityLevel`, `getQualitySettings`, `qualityLabel`.
- `WorldBuilder.ts`: monta o distrito — `Ground` (terreno de fundo 340 m + remendos de solo: quintais em terra/gravilha, relva), `RoadSystem`, `BuildingSystem`, `PropSystem`, `VegetationSystem`; agrega colisores (edifícios + props + troncos), regiões de solo, ocultadores de câmara (edifícios + props grandes) e estatísticas (`WorldBuildStats`); liga luzes de candeeiros; `dispose()` completo.
- `CameraConfiguration.ts`: distância 6 m, altura 0,8 m, altura do alvo 1,5 m, pitch entre −0,25 e 1,15 rad, sensibilidade 0,0025 rad/px, suavização 10/s.
- `CameraController.ts`: câmara orbital de terceira pessoa; Pointer Lock com fallback de arrastar; suavização do alvo e da distância; `getOccluders?: () => readonly Aabb3D[]`; quando há oclusão, aproxima a câmara ao longo do raio alvo→câmara; `isOccluded`; `dispose()`.

### `src/environment/`
- `lighting/LightingSystem.ts`: céu procedural (domo de 300 m com shader de gradiente zénite→horizonte + halo solar), `DirectionalLight` (sol, `azimuth 0.86`, `elevation 0.9`, intensidade 2,55, mapa de sombra 74 m de meio-lado), `AmbientLight` (0,34), `HemisphereLight` (0,98), `Fog` (`0xe0d4bf`, 78…265 m). Sombras estáticas: `shadowMap.autoUpdate = false` e `needsUpdate = true` apenas no arranque, troca de qualidade ou `requestShadowRefresh()`. `applyQuality(preset)` trata sombras, tipo (basic/pcf/soft), tamanho do mapa; `update(cameraPosition)` mantém o domo centrado na câmara.
- `materials/MaterialKeys.ts`: união de tipos das chaves de material.
- `materials/MaterialLibrary.ts`: 65 materiais de paleta + 10 letreiros; texturas procedurais em `DataTexture` (128²/256², sRGB, repeat, mipmaps) para 21 padrões e `CanvasTexture` 512 × 112 para letreiros (fallback 4 × 4 em Node); cache de materiais e letreiros; `setAnisotropy`; propriedades físicas controladas (roughness ≥ 0,12; metalness ≤ 0,55; sem brilho artificial); `dispose()` único e idempotente.
- `materials/StaticMeshBuilder.ts`: construção e fusão de geometria por material (`BoxGeometry` com UVs escaladas por tamanho físico, cilindros, esferas, planos, telhados, etc.) usando `mergeGeometries`; devolve um `Mesh` por material por grupo construído.
- `roads/RoadLayout.ts`: cálculo puro do layout — intervalos de asfalto, passeios, lancis e cunhais (subtração de intervalos nos cruzamentos, sem sobreposições); `computeRoadLayout(roads, halfExtent, sidewalkWidth?)`.
- `roads/RoadSystem.ts`: gera asfalto, passeios elevados (+0,14 m), lancis, sarjetas e marcações (branco/amarelo) fundidas; regista regiões de solo para cada troço de passeio.
- `buildings/BuildingDefinitions.ts`: tipos (`Facing`, `BuildingKind`, `RoofType`, `StorefrontDefinition`, `WindowStyle`, `BuildingDefinition`).
- `buildings/BuildingFactory.ts`: fábrica paramétrica — embasamento, paredes, pilastras, cornijas, janelas com profundidade (moldura, peitoril, vidro, grades/contraventos, varanda), portas, montra + toldo + letreiro, alpendre, coberturas (plana com platibanda/caixa d'água/casa de máquinas, duas águas, quatro águas), etc. Gera também a caixa ocultadora da câmara (apenas paredes estruturais).
- `buildings/BuildingSystem.ts`: constrói os 11 edifícios, devolve grupo, edifícios, caixas de câmara e total de malhas; regista colisores AABB e remove materiais duplicados através da biblioteca.
- `props/PropSystem.ts`: largo (fonte com cortinas de água, bancos, plantadores, pilaretes), quiosque, bancas de mercado com produtos, muros de quintal + portões metálicos, contentores, candeeiros, postes + cabos em catenária, tampas de esgoto, sarjetas, mureta/grade perimetral; regista colisores, ocultadores de câmara e regiões de solo (praça, bancas, quiosque).
- `vegetation/VegetationSystem.ts`: 37 árvores (copas, árvores de fruta, palmeiras) e 19 arbustos fundidos por material; registra um círculo de colisão por tronco.

### `src/player/` (Stage 2, mantido; extensão de solo do Stage 3)
- `PlayerConfiguration.ts`: velocidades (4,2 / 7,4 m/s), salto 6,6 m/s, gravidade 20 m/s², aceleração 38 m/s², rotação, raio 0,35 m, limiares de animação.
- `PlayerInput.ts`: `InputState` puro + `PlayerInput` (DOM; WASD, Shift, Espaço, limpeza em blur/visibilidade).
- `PlayerMovement.ts`: `normalizeMoveInput`, `cameraRelativeDirection`, `wrapAngle`; movimento trapezoidal, salto, gravidade, resolução via `PhysicsWorld`; **extensão compatível**: usa `CollisionResult.groundHeight` para subir degraus baixos quando apoiado e descer suavemente (≤ 0,3 m) ao sair de zonas elevadas; expõe `groundHeight`.
- `Player.ts`: rig procedural (17 meshes) + sombra de contacto.
- `PlayerAnimation.ts`: `resolveAnimationState` + poses procedurais `idle`, `walk`, `run`, `jump`, `fall`.
- `PlayerController.ts`: orquestração input → movimento → transform visual (passa `groundHeight` para o modelo) → animação.

### `src/physics/`
- `PhysicsWorld.ts`: interface mínima (`groundY`, `resolve(position, radius)`); `CollisionResult` inclui `groundHeight?` opcional.
- `FlatGroundWorld.ts`: solver plano do Stage 2 (mantido para testes e como reserva).
- `StaticCollisionWorld.ts`: solver do bairro — limites ±halfExtent, caixas AABB, círculos, regiões de solo elevadas; 3 passagens de resolução caixa→círculo com deslize; empurra para fora se o centro estiver dentro de uma caixa; `addBox`, `addCircle`, `addGroundRegion`, `addCameraCollider`, `groundHeightAt`, `resolve`.
- `CameraCollision.ts`: `segmentAabbEntryRatio` (slab test contra AABB insuflado), `resolveCameraOcclusion(target, desired, occluders, { padding 0.28, margin 0.12 })` — devolve a posição segura ao longo do raio; se o alvo já estiver dentro da caixa insuflada, a câmara fica no alvo (nunca atravessa a parede).

### `src/interface/`
- `FpsMonitor.ts`: overlay DOM leve (apenas dev) com FPS e tempo de frame.
- `ControlsHint.ts`: indicação discreta dos controlos (WASD, Shift, Espaço, Rato, 1/2/3 gráficos com o preset ativo), `pointer-events: none`.

### `src/utils/`
- `WebGL.ts`: deteção de suporte WebGL com mensagem de falha.

### `src/main.ts`
- Bootstrap, seleção de elementos DOM, leitura de `?quality=low|medium|high` (`parseQualityLevel`), tratamento de erro fatal, handle de debug apenas em `import.meta.env.DEV`: `getState`, `setQuality`, `teleport`, `setCameraLook`, `inspectCamera`, `clearInspectCamera`.

## Fluxo de execução (loop)
1. `Game` constrói o mundo uma vez (`WorldBuilder.build()`), liga colisores/ocultadores ao jogador e à câmara e aplica o preset gráfico inicial.
2. `GameLoop` chama `Game.update(dt)` com `dt` limitado.
3. `Game.update`:
   - `PlayerController.update(dt, cameraYaw)`: lê input; `PlayerMovement.update` resolve direção, velocidade, salto, gravidade e colisão; aplica transform (com a cota de solo em `movement.groundHeight`) e animação;
   - `CameraController.update(dt, playerPosition)` calcula a posição orbital e aplica a oclusão contra `world.cameraBoxes` (ou, em dev, a câmara de inspeção substitui temporariamente a câmara orbital);
   - `LightingSystem.update(camera.position)` mantém o céu centrado na câmara;
   - `FpsMonitor.update(dt)` (dev).
4. `SceneManager.render()` (sombras estáticas; sem pós-processamento).

## Decisões de fronteira
- **Movimento/input puros**: `PlayerMovement`, `InputState`, `WorldCoordinates`, `RoadLayout` e `CameraCollision` são testáveis em Node sem DOM.
- **Física substituível**: `PlayerMovement` só conhece `PhysicsWorld`; `StaticCollisionWorld` é um adaptador intercambiável (um adaptador Rapier futuro implementaria o mesmo contrato e as mesmas cotas de solo).
- **Dados vs. construção**: `bairro-nova-esperanca.ts` descreve; `WorldBuilder` e os subsistemas constroem; alterar o bairro não exige tocar no motor.
- **Renderização seletiva**: malhas estáticas fundidas por material; objetos puramente decorativos não têm colisores nem ocultadores; apenas volumes relevantes entram na colisão/oclusão.
- **Câmara**: a oclusão usa apenas as paredes estruturais dos edifícios (sem beirais/varandas), garantindo que o alvo (jogador) nunca fica dentro de uma caixa insuflada; o jogador pode assim encostar-se a fachadas sem colapsar a câmara.

## Notas de desempenho (medições reais em `TESTING.md`)
- Distrito: 225 malhas + 1 objeto de linhas (cabos), ~226 chamadas de desenho estimadas, 205 068 triângulos, 73 materiais, 31 texturas (21 padrões + 10 letreiros), construção em ~0,35–0,5 s.
- Em jogo (vista de arranque): `renderer.info` ≈ 136 chamadas, ~181,8 mil triângulos; vista aérea completa: 244 chamadas, ~208,4 mil triângulos.
- Sombras: um único mapa estático (512/1024/2048 conforme preset), re-renderizado apenas quando necessário; Low sem sombras.
- Sem pós-processamento; `pixelRatio` efetivo = `min(devicePixelRatio, preset)`; `maxDeltaSeconds` 0,1.
- Sem dependências novas no Stage 3 (apenas Three.js, TypeScript, Vite, Vitest).
