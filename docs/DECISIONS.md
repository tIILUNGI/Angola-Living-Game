# Decisions — ANGOLA LIFE

## Stage 0 / Stage 1

### D-001 — Localização do projeto
- **Decisão:** criar projeto em `C:\Users\us\Documents\Default Project\angola-life`.
- **Motivo:** pasta irmã de `re-lab`, evita poluir `C:\Users\us` (home).

### D-002 — Stack mínima Stage 1
- **Decisão:** Vite + TypeScript + Three.js + Vitest.
- **Motivo:** cumprir manual com menor peso e sem dependências desnecessárias.
- **Não incluído:** Rapier, Playwright browsers, assets externos.

### D-003 — Scaffold manual
- **Decisão:** criar ficheiros manualmente (sem `npm create vite` interativo).
- **Motivo:** controlo total, evitar prompts/ficheiros inesperados.

### D-004 — WebGL check antes do renderer
- **Decisão:** verificar WebGL num canvas de probe (não o canvas principal).
- **Motivo:** evitar problemas de contexto preso ao canvas antes do Three.js.

### D-005 — Sem módulos de gameplay no Stage 1
- **Decisão:** criar estrutura de pastas, mas não implementar sistemas de gameplay/placeholders enganosos.
- **Motivo:** cumprir regra de não simular funcionalidades.

### D-006 — Monitor FPS dev-only
- **Decisão:** FPS overlay apenas em `import.meta.env.DEV`.
- **Motivo:** útil para otimização sem poluir build de produção.

### D-007 — Sem sombras dinâmicas no Stage 1
- **Decisão:** iluminação simples sem shadow map.
- **Motivo:** reduzir custo GPU na base; sombras serão avaliadas quando houver conteúdo real.

## Stage 2 — Player Foundation

### D-008 — Física cinemática própria com interface substituível
- **Decisão:** não instalar Rapier; criar `PhysicsWorld` (interface) + `FlatGroundWorld` (chão plano e limites ±40 m).
- **Motivo:** requisito do Stage 2; mantém `PlayerMovement` independente do motor e permite adaptador Rapier futuro.

### D-009 — Lógica pura separada de Three.js/DOM
- **Decisão:** `PlayerMovement`, `InputState`, helpers de direção/normalização e matemática da câmara não dependem de Three.js/DOM; `Player` é apenas a camada visual.
- **Motivo:** testabilidade real em Node e cumprimento da separação lógica/renderização.

### D-010 — Integração horizontal trapezoidal
- **Decisão:** integrar a posição horizontal com a média das velocidades anterior/atual.
- **Motivo:** reduzir deriva entre FPS (um teste inicial com Euler explícito mostrou ~4,8 cm de diferença entre 30 e 120 FPS em 0,5 s; com trapezoidal a diferença fica abaixo de 1 cm, e a velocidade coincide exatamente).

### D-011 — Câmara: Pointer Lock com fallback de arrastar
- **Decisão:** clique na cena pede Pointer Lock; se recusado/indisponível, arrastar com botão esquerdo roda a câmara. Alvo seguido com suavização exponencial (`1 - exp(-k*dt)`), rotação imediata.
- **Motivo:** experiência de jogo padrão no browser e funcionamento garantido em ambientes sem Pointer Lock (incluindo testes automatizados).

### D-012 — Movimento relativo à câmara e yaw do jogador
- **Decisão:** eixos de input rodados pelo yaw da câmara; personagem roda suavemente para a direção de movimento. Modelo procedural está voltado para +Z local; rotação inicial π (de costas para a câmara em yaw 0).
- **Motivo:** controlo intuitivo WASD + rato e base para futura troca por GLB.

### D-013 — Animação procedural por estado real
- **Decisão:** `resolveAnimationState` escolhe `idle`/`walk`/`run`/`jump`/`fall` a partir de `grounded`, `velocity.y` e `horizontalSpeed`; poses aplicadas diretamente aos pivôs.
- **Motivo:** estado visual corresponde ao estado físico; baixo custo e sem assets externos. Substituível por `AnimationMixer` no futuro.

### D-014 — Upgrade de segurança `vitest` 3 → 4.1.12
- **Decisão:** atualizar `vitest` para `~4.1.12` em vez de `npm audit fix --force` para 5.x.
- **Motivo:** elimina as 3 vulnerabilidades (incluindo `tinypool` critical) mantendo compatibilidade com Vite 7 e Node 24; 45 testes passam. `npm audit fix --force` não foi executado.

### D-015 — Handle de diagnóstico apenas em dev
- **Decisão:** expor `window.__ANGOLA_DEBUG__.getState()` somente quando `import.meta.env.DEV`.
- **Motivo:** permite validação funcional no browser sem instrumentação permanente no build de produção.

### D-016 — Interface de controlos não intercetável
- **Decisão:** `ControlsHint` e `FpsMonitor` dentro de `#overlay-root` com `pointer-events: none`.
- **Motivo:** a UI nunca rouba cliques/arrastos destinados à cena.
