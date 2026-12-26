# Architecture — ANGOLA LIFE

## Princípios
- Separação de responsabilidades (core/world/player/npc/systems/interface).
- Regras de jogo independentes de rendering/UI (a reforçar nas próximas etapas).
- Evolução incremental, sem acoplamento desnecessário.
- Otimização desde o início (hardware modesto).

## Stage 1 — módulos implementados

### `src/core/`
- `GameConfiguration.ts`: configuração central (nome, versão, limites de delta, pixel ratio, câmara, fog).
- `GameLoop.ts`: loop RAF com `deltaSeconds` limitado.
- `SceneManager.ts`: cria/possui `WebGLRenderer`, `Scene`, `PerspectiveCamera`, luzes e chão; trata resize; faz dispose de recursos.
- `Game.ts`: orquestra inicialização, WebGL check, start/stop/dispose.

### `src/interface/`
- `FpsMonitor.ts`: overlay DOM leve para FPS/frame ms (apenas dev).

### `src/utils/`
- `WebGL.ts`: deteção de suporte WebGL com mensagem de falha.

### `src/main.ts`
- Bootstrap da app, seleção de elementos DOM, tratamento de erro fatal com UI clara.

## Estrutura de pastas (preparada)
Pastas criadas para etapas futuras: `world/`, `player/`, `npc/`, `systems/`, `physics/`, `assets/`, `data/`.  
Nenhum módulo de gameplay foi implementado no Stage 1.

## Fluxo de execução
1. `main.ts` carrega CSS e configuração.
2. Obtém `canvas` e `overlay-root`.
3. `Game` valida WebGL.
4. `SceneManager` inicializa renderer/cena/câmara/luzes/chão.
5. `GameLoop` inicia RAF.
6. A cada frame: update (FPS monitor) + render.
7. `beforeunload` / dispose limpa listeners e recursos Three.js.

## Notas técnicas
- `pixelRatio` limitado a 2.
- `maxDeltaSeconds` limitado para evitar saltos grandes após tab inativa.
- Renderer usa `setSize(..., false)` para respeitar layout CSS.
- Recursos Three.js (geometrias/materiais/renderer) são descartados no `dispose()`.
