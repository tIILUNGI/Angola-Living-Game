# ANGOLA LIFE

Simulador de vida em mundo aberto 3D inspirado na realidade urbana, social, económica e cultural de Angola.

> Estado: **Stage 1 (Foundation)** — base técnica 3D funcional. Sem gameplay implementado.

## O que existe nesta versão (Stage 1)

- Projeto Vite + TypeScript (strict) configurado.
- Renderização Three.js com cena, câmara perspetiva, iluminação e plano de chão.
- Verificação de suporte WebGL com falha tratada de forma clara.
- Loop de renderização (`requestAnimationFrame`) com `delta` limitado.
- Monitor de FPS leve (apenas em desenvolvimento).
- Tratamento de redimensionamento da janela.
- Limpeza/disposal de recursos de renderização.
- Testes unitários básicos (Vitest) e scripts npm.

## O que ainda não existe (intencionalmente)

- Personagem jogável, movimento, física.
- Cidade/mapa, NPCs, diálogos.
- Economia, missões, empregos, inventário, loja.
- Menus de jogo, HUD completo, save/load.
- Assets 3D externos, áudio, multiplayer.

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
  core/             # bootstrap, loop, cena/renderer, config
  interface/        # UI/HUD (FPS monitor)
  utils/            # utilitários (WebGL)
  world/            # (Stage 3+)
  player/           # (Stage 2+)
  npc/              # (Stage 4+)
  systems/          # (Stage 5+)
  physics/          # (quando necessário)
  assets/           # loaders/catálogo (futuro)
  data/             # dados/definições (futuro)
tests/              # testes unitários
docs/               # documentação do projeto
```

## Documentação

- `docs/GDD.md`
- `docs/ARCHITECTURE.md`
- `docs/ROADMAP.md`
- `docs/ASSET_CATALOG.md`
- `docs/TESTING.md`
- `docs/CHANGELOG.md`
- `docs/KNOWN_ISSUES.md`
- `docs/DECISIONS.md`

## Notas

- Projeto criado com restrição de disco: dependências mínimas, sem browsers Playwright, sem assets 3D externos nesta fase.
- A base foi desenhada para separar regras de jogo/render/UI e permitir evolução incremental.
