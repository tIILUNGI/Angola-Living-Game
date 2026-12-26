# Architecture — ANGOLA LIFE

## Princípios
- Separação de responsabilidades (core / player / world / physics / interface).
- Lógica de jogo independente de rendering/UI (PlayerMovement e InputState não importam Three.js nem DOM).
- Contratos estáveis para permitir substituir implementações (ex.: Rapier no futuro).
- Evolução incremental, sem acoplamento desnecessário.
- Otimização desde o início (hardware modesto).

## Mapa de módulos (estado atual — Stage 2)

### `src/core/`
- `GameConfiguration.ts`: configuração central (versão, limites de delta, pixel ratio, câmara, fog), mais `world`, `player` e `camera` (configs das etapas seguintes).
- `GameLoop.ts`: loop RAF com `deltaSeconds` limitado (`maxDeltaSeconds`).
- `SceneManager.ts`: cria/possui `WebGLRenderer`, `Scene`, `PerspectiveCamera`, luzes e chão; trata resize; faz dispose de recursos.
- `Game.ts`: orquestra tudo — WebGL check, `SceneManager`, `FlatGroundWorld`, `PlayerInput`, `Player`, `PlayerController`, `CameraController`, `FpsMonitor`, `ControlsHint`, loop e dispose.

### `src/player/` (Stage 2)
- `PlayerConfiguration.ts`: velocidades (caminhada 4.2 m/s, corrida 7.4 m/s), salto 6.6 m/s, gravidade 20 m/s², aceleração 38 m/s², velocidade de rotação, raio de colisão e limiares de animação.
- `PlayerInput.ts`:
  - `InputState` — tracker puro de teclas (axes, corrida, salto edge-triggered). Testável sem DOM.
  - `PlayerInput` — ligações DOM (keydown/keyup/blur/visibilitychange), limpa teclas ao perder foco, ignora auto-repeat, previne scroll no Espaço.
- `PlayerMovement.ts` — lógica pura (sem Three.js/DOM):
  - `normalizeMoveInput` (diagonal normalizada), `cameraRelativeDirection` (input relativo à câmara), `wrapAngle`.
  - `PlayerMovement`: aceleração/desaceleração horizontais com integração trapezoidal, rotação suave da personagem, salto só do chão, gravidade, integração vertical, resolução via `PhysicsWorld`.
- `Player.ts` — camada visual (`Player`): rig procedural (cabeça, tronco, braços, pernas, cintura, sombra de contacto, `referenceCenter`). Expõe o pivô `upperBody` e os pivôs dos membros. `setTransform(...)` posiciona a raiz no chão e o corpo à altura dos pés. `dispose()` liberta geometrias/materiais.
- `PlayerAnimation.ts` — `resolveAnimationState(...)` puro + `PlayerAnimation`: poses procedurais `idle`, `walk`, `run`, `jump`, `fall` derivadas do estado real (grounded, velocidade vertical, velocidade horizontal).
- `PlayerController.ts` — orquestrador: input → movimento → transform visual → animação. Expõe `getDebugState()`.

### `src/world/` (Stage 2)
- `CameraConfiguration.ts`: distância 6 m, altura 0.8 m, altura do alvo 1.5 m, pitch entre -0.25 e 1.15 rad, sensibilidade 0.0025 rad/px, suavização 10/s.
- `CameraController.ts`:
  - Funções puras testáveis: `clampPitch`, `computeOrbitOffset`, `applyLookDelta`.
  - `CameraController`: câmara orbital de terceira pessoa atrás do jogador; segue com suavização exponencial do alvo; rotação com Pointer Lock (clique na cena) e fallback de arrastar; `dispose()` remove listeners e liberta o lock.

### `src/physics/`
- `PhysicsWorld.ts`: interface mínima (`groundY`, `resolve(position, radius)`), preparada para um motor físico futuro (ex.: Rapier) sem alterar `PlayerMovement`.
- `FlatGroundWorld.ts`: solver cinemático Stage 2 — chão plano em `groundY` e área jogável quadrada `±halfExtent` (40 m). Impede atravessar o chão e sair dos limites.

### `src/interface/`
- `FpsMonitor.ts`: overlay DOM leve (apenas dev) com FPS e tempo de frame.
- `ControlsHint.ts`: indicação discreta dos controlos, `pointer-events: none`.

### `src/utils/`
- `WebGL.ts`: deteção de suporte WebGL com mensagem de falha.

### `src/main.ts`
- Bootstrap, seleção de elementos DOM, tratamento de erro fatal, handle de debug `window.__ANGOLA_DEBUG__` apenas em `import.meta.env.DEV`.

## Fluxo de execução (loop)
1. `GameLoop` chama `Game.update(dt)` com `dt` limitado.
2. `Game.update`:
   - `PlayerController.update(dt, cameraYaw)`:
     - lê `PlayerInput` (axes, run, `consumeJump()`);
     - `PlayerMovement.update(...)` resolve direção relativa à câmara, velocidade, salto, gravidade e colisão;
     - `Player.setTransform(...)` aplica posição/rotação ao rig visual;
     - `PlayerAnimation.update(...)` escolhe e aplica a pose correspondente ao estado real.
   - `CameraController.update(dt, playerPosition)` suaviza o alvo e posiciona a câmara orbital.
   - `FpsMonitor.update(dt)` (dev).
3. `SceneManager.render()`.

## Decisões de fronteira
- **Movimento/input puros**: `PlayerMovement`, `InputState`, helpers e matemática da câmara não dependem de Three.js/DOM, o que permite testes unitários reais em Node.
- **Separar lógica de renderização**: `PlayerController` decide estado; `Player` apenas representa.
- **Física substituível**: `PlayerMovement` só conhece a interface `PhysicsWorld`. Trocar por Rapier implica criar um adaptador que implemente `resolve()` (cápsula vs. mundo, edifícios, etc.).
- **Animação substituível**: o rig procedural está isolado em `Player`; um modelo GLB pode substituir o grupo `character` e ser conduzido por `AnimationMixer`, mantendo `PlayerController`/`PlayerMovement`.

## Notas de desempenho
- Personagem: 17 meshes, geometrias reutilizadas entre membros, materiais `MeshStandardMaterial` simples, sem texturas.
- Sem shadow maps; apenas uma sombra de contacto (círculo transparente) sob o jogador.
- `pixelRatio` limitado a 2; `maxDeltaSeconds` 0.1.
- Sem dependências novas no Stage 2.
