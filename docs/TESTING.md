# Testing — ANGOLA LIFE

## Configuração
- Runner: Vitest 4.1.12 (`npm run test`)
- Ambiente: `node`
- Typecheck: `npm run typecheck` (`tsc --noEmit`, strict)
- Build: `npm run build` (`tsc --noEmit && vite build`)

## Testes unitários — estado atual (Stage 2)

| Ficheiro | Testes | O que verifica |
|---|---|---|
| `tests/core/GameConfiguration.test.ts` | 4 | identidade/config (versão 0.2.0), limites de render, config de player/câmara/mundo |
| `tests/utils/WebGL.test.ts` | 3 | ausência de DOM, falha de contexto, sucesso com webgl2 |
| `tests/player/PlayerInput.test.ts` | 9 | teclas simultâneas, corrida com ambos os Shift, salto edge-triggered, teclas desconhecidas, auto-repeat, blur limpa teclas, visibilidade oculta limpa teclas, dispose remove listeners |
| `tests/player/PlayerMovement.test.ts` | 20 | normalização diagonal, direção relativa à câmara, aceleração/desaceleração, velocidade walk/run, independência de FPS (30/60/120), rotação para direção, salto só do chão, sem duplo salto, gravidade, queda de altura, aterragem, anti-tunneling, limites ±X/±Z |
| `tests/player/PlayerAnimation.test.ts` | 3 | mapeamento estado físico → animação, poses procedurais (membros/lean), transições walk/run/jump/fall/idle |
| `tests/world/CameraController.test.ts` | 6 | clamp de pitch, posição orbital por yaw/pitch, sensibilidade do rato, limites verticais, wrap de yaw |

**Total: 6 ficheiros, 45 testes** (Stage 1 tinha 6; foram adicionados 39).

## Resultados executados (Stage 2)

- `npm run typecheck` — **passou**.
- `npm run test` — **6 ficheiros, 45 testes, 45 passaram** (Vitest 4.1.12).
- `npm run build` — **passou** (Vite 7.3.8; aviso de chunk > 500 kB, ver `KNOWN_ISSUES.md`).
- `npm audit` — **0 vulnerabilidades** após upgrade para `vitest@4.1.12`.

## Verificação funcional no browser (sem Playwright)
Executada via browser integrado do OpenCode em `http://127.0.0.1:5173/` (dev server Vite), usando eventos de teclado/rato e o handle de dev `window.__ANGOLA_DEBUG__.getState()`.

| Critério | Resultado observado |
|---|---|
| Jogo abre sem erros | `title: ANGOLA LIFE`, `fatal: false`, consola sem erros/avisos |
| Personagem visível | Personagem procedural visível (cabeça/tronco/braços/pernas/sombra) no screenshot |
| Movimento W | `position.z: 0 → -5.02` em 1.2 s; `animationState: walk`; `horizontalSpeed: 4.2` |
| Corrida (Shift) | `horizontalSpeed: 7.4`; `animationState: run`; screenshot mostra passada mais ampla |
| Parar | `horizontalSpeed: 0`; `animationState: idle` |
| Diagonal W+D | velocidade `(2.9698, -2.9698)`; módulo `4.2` (não 5.94); `facingYaw ≈ 2.356` (135°) |
| Salto | `y: 0 → 0.54 → 0.98 → 0.91 → 0.16 → 0`; estados `jump → fall → idle`; `grounded` volta a `true`; `y` nunca negativo |
| Sem duplo salto | 2.º Espaço em pleno ar: `vy 3.266 → 1.268` em 50 ms (continua a gravidade; não repõe 6.6) |
| Novo salto após aterrar | `grounded: true` → Espaço → `y: 0.68`, `animationState: jump` |
| Perda de foco | `blur` com W+Shift: `speed 7.4 → 0`, `animationState: run → idle` |
| Câmara (rato) | arrastar (+100, −50) px → `yaw: 0 → -0.25`, `pitch: 0.3 → 0.175`; posição da câmara orbitou |
| Limites verticais | pitch máximo `1.15`, mínimo `-0.25` |
| Seguimento | câmara acompanha a posição do jogador (ex.: jogador `z=-5.016`, câmara `z=1.102`) |
| Redimensionamento | 800×526 (buffer 1200×789) → 600×400 (900×600) → restaurado 800×526/1200×789 |
| Limites da área | corrida 4 s contra o limite: `z = -39.65` (= 40 − raio 0.35), `horizontalSpeed: 0`, `idle` |
| FPS | 60 FPS / ~16.7 ms em repouso, em movimento, em corrida e após salto (amostras ≥ 3 s) |
| Colisão com o chão | `y` mínimo observado = 0; sem valores negativos em nenhuma amostra |

Screenshots capturados e anexados à conversa do relatório (idle inicial, walk, run, câmara rodada, salto em pleno ar).

## Não coberto automaticamente (Stage 2)
- Testes E2E Playwright (não instalado por restrição de dependências).
- Testes unitários DOM do `CameraController`/`Player` além da matemática/rig (validação feita no browser).
- Colisão da câmara com edifícios, colisão com objetos do mundo (não existem no Stage 2).
