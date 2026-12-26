# ANGOLA LIFE

Simulador de vida em mundo aberto 3D inspirado na realidade urbana, social, económica e cultural de Angola.

> Estado: **Stage 2 (Player Foundation) — aprovado** — personagem controlável, câmara de terceira pessoa, movimento/salto com física cinemática e animação procedural. Ainda sem cidade, NPCs ou sistemas de gameplay.

## O que existe nesta versão (Stage 2)

- Projeto Vite + TypeScript (strict) com Three.js.
- Cena base: câmara perspetiva, iluminação, plano de chão, fog.
- Verificação de suporte WebGL com falha tratada de forma clara.
- **Personagem procedural** (cabeça, tronco, braços, pernas, ponto de referência central, sombra de contacto) — não é um cubo; estrutura preparada para substituição futura por GLB/glTF + animações.
- **Input de teclado**: W/S/A/D, Shift (correr), Espaço (saltar); movimento diagonal normalizado; suporte multi-tecla; sem salto repetido no ar; teclas limpas ao perder foco/visibilidade.
- **Movimento independente de FPS**: velocidade e aceleração por `deltaSeconds`; integração trapezoidal no plano horizontal.
- **Física cinemática simples**: gravidade, velocidade vertical, salto, contacto com o chão, limites da área jogável (40 m de raio ao centro), sem atravessar o chão. Interface `PhysicsWorld` preparada para um motor futuro (ex.: Rapier).
- **Câmara de terceira pessoa**: segue o jogador com suavização, rotação horizontal/vertical pelo rato (Pointer Lock com fallback de arrastar), limites de pitch, distância/altura configuráveis.
- **Animação procedural**: `idle`, `walk`, `run`, `jump`, `fall` derivados do estado real do jogador.
- **Interface**: dica discreta de controlos (não intercetável), monitor de FPS apenas em desenvolvimento.
- Redimensionamento da janela funcional.
- Limpeza/disposal de recursos de renderização, input e câmara.
- Testes unitários (Vitest) e scripts npm.

## Controlos

| Tecla | Ação |
|---|---|
| `W` `A` `S` `D` | Mover (relativo à câmara) |
| `Shift` | Correr |
| `Espaço` | Saltar |
| Rato (clique na cena para capturar; `Esc` para libertar) | Rodar câmara |
| Arrastar com o botão esquerdo | Alternativa à captura do rato |

## O que ainda não existe (intencionalmente)

- Cidade/mapa (Luanda), ruas, edifícios, veículos, props.
- NPCs, diálogos, missões, empregos, economia, inventário, lojas.
- Menus de jogo, HUD completo, save/load.
- Assets 3D/áudio externos, multiplayer.
- Colisão da câmara com edifícios (não há edifícios ainda).

## Requisitos

- Node.js (testado com v24.x)
- npm
- Navegador com suporte WebGL

## Instalação

```bash
npm install
```

## Scripts

```bash
npm run dev        # servidor de desenvolvimento (Vite)
npm run build      # typecheck + build de produção
npm run preview    # pré-visualização do build
npm run test       # testes unitários (Vitest)
npm run typecheck  # verificação TypeScript (strict)
```

## Estrutura (resumo)

```text
public/assets/      # assets do jogo (vazio por agora)
src/
  core/             # Game, GameLoop, GameConfiguration, SceneManager
  player/           # Player, PlayerController, PlayerInput, PlayerMovement, PlayerAnimation, PlayerConfiguration
  world/            # CameraController, CameraConfiguration
  physics/          # PhysicsWorld (interface), FlatGroundWorld (solver cinemático)
  interface/        # FpsMonitor (dev), ControlsHint
  utils/            # WebGL
  npc/ systems/ assets/ data/   # reservadas para etapas futuras
tests/              # testes unitários (Vitest)
docs/               # documentação do projeto
```

## Nota de desenvolvimento

Em modo `dev` existe um handle de diagnóstico apenas para desenvolvimento:

```js
window.__ANGOLA_DEBUG__.getState()
// { version, player: { position, velocity, grounded, horizontalSpeed, facingYaw, animationState }, camera: { yaw, pitch, position }, fps }
```

Não é exposto no build de produção (`import.meta.env.DEV`).

## Documentação

- `docs/GDD.md`
- `docs/ARCHITECTURE.md`
- `docs/ROADMAP.md`
- `docs/ASSET_CATALOG.md`
- `docs/TESTING.md`
- `docs/CHANGELOG.md`
- `docs/KNOWN_ISSUES.md`
- `docs/DECISIONS.md`
