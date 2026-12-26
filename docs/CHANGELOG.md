# Changelog — ANGOLA LIFE

## [0.2.0] - 2026-12-26

### Added (Stage 2 — Player Foundation)
- Personagem procedural (`src/player/Player.ts`): cabeça, tronco, braços, pernas, cinto, cabelo, olhos, sombra de contacto, `referenceCenter` e hierarquia de pivôs para animação.
- `PlayerConfiguration` com velocidades, salto, gravidade, aceleração, rotação, raio e limiares de animação configuráveis.
- `PlayerInput` + `InputState`: WASD, Shift, Espaço; multi-tecla; salto edge-triggered; limpeza em `blur`/`visibilitychange`; dispose de listeners.
- `PlayerMovement`: direção relativa à câmara, aceleração/desaceleração, rotação suave da personagem, salto só do chão, gravidade, integração trapezoidal horizontal, limites da área.
- `PhysicsWorld` (interface) + `FlatGroundWorld` (solver cinemático de chão plano e limites ±40 m).
- `CameraController` + `CameraConfiguration`: câmara orbital de terceira pessoa com seguimento suavizado, Pointer Lock, fallback de arrastar, limites de pitch.
- `PlayerAnimation`: poses procedurais `idle`, `walk`, `run`, `jump`, `fall` a partir do estado real.
- `PlayerController`: orquestração input → movimento → transform → animação.
- `ControlsHint`: indicação discreta de controlos no ecrã (não bloqueia input).
- `Game.getDebugState()` + `window.__ANGOLA_DEBUG__` apenas em desenvolvimento.
- 39 novos testes unitários (total 45) para input, movimento/física, animação e matemática da câmara.

### Changed
- `GameConfiguration` atualizado para versão 0.2.0 com `world`, `player`, `camera` e `showControlsHint`.
- `Game` integra jogador, câmara, física e interfaces; dispose ampliado.
- `FpsMonitor` expõe `currentFps`; CSS do ecrã atualizado (cursor, dica de controlos).

### Fixed (manutenção do Stage 1)
- `npm audit`: 3 vulnerabilidades (1 moderate, 2 critical) em `vitest`/`@vitest/mocker`/`tinypool` (dev-only) resolvidas com upgrade compatível para `vitest@4.1.12` (suporta Vite 7 / Node 24). `npm audit` passou a reportar 0 vulnerabilidades.
- `favicon.ico` 404: adicionado `public/favicon.svg` e `<link rel="icon">`.
- Data do registo do Stage 1 corrigida para 2026-12-26.

## [0.1.0] - 2026-12-26

### Added (Stage 1 — Foundation)
- Projeto inicial Vite + TypeScript criado em `angola-life/`.
- Configuração strict de TypeScript e scripts npm (`dev`, `build`, `preview`, `test`, `typecheck`).
- Cena Three.js inicial com renderer, câmara perspetiva, iluminação e plano de chão.
- Loop de renderização com controlo de delta.
- Verificação de suporte WebGL com mensagem de erro tratada.
- Monitor FPS leve (apenas desenvolvimento).
- Resize handling e cleanup/dispose de recursos.
- Testes unitários básicos (configuração e WebGL util).
- Documentação inicial do projeto (README + docs Stage 1).
