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

## Stage 3 — First Urban Block: Bairro Nova Esperança

### D-017 — Dados declarativos + construção modular em vez de cena "hardcoded"
- **Decisão:** o bairro é descrito em `src/data/world/bairro-nova-esperanca.ts` (vias, 11 edifícios, muros, praça, mobiliário, vegetação) e construído por `WorldBuilder` através de `RoadSystem`, `BuildingSystem`, `PropSystem` e `VegetationSystem`; o layout de ruas é derivado por `computeRoadLayout` (subtração de intervalos nos cruzamentos).
- **Motivo:** uma única fonte de verdade, verificável por testes (`WorldLayout`, `RoadSystem`), sem sobreposições entre asfalto/passeios/cunhais e sem tocar no motor para ajustar o bairro.

### D-018 — Sem Rapier; extensão compatível da física própria
- **Decisão:** manter a interface `PhysicsWorld` e implementar `StaticCollisionWorld` (limites ±60, caixas AABB, círculos, regiões de solo elevadas, 3 passagens de resolução com deslize). Adicionar apenas `CollisionResult.groundHeight?` para cotas de solo; `PlayerMovement` sobe degraus baixos quando apoiado e desce suavemente (≤ 0,3 m) ao sair de zonas elevadas.
- **Motivo:** autorização do Stage 3 não prevê Rapier; o contrato e o comportamento do Stage 2 mantêm-se; um adaptador Rapier futuro continua possível.
- **Limite conhecido:** uma fenda mais estreita que o diâmetro do jogador não é atravessada (o solver empurra para fora em vez de deixar passar).

### D-019 — Geometria fundida por material em vez de instancing
- **Decisão:** `StaticMeshBuilder` constrói e funde geometria por material por grupo (com UVs escaladas pelo tamanho físico) e devolve uma malha por material; não se usa `InstancedMesh` nesta escala.
- **Motivo:** reduzir centenas de peças a ~226 chamadas de desenho sem precisar de gestão de instâncias; a memória/dispose é simples (um dono por geometria fundida). `InstancedMesh` fica reservado para vegetação/veículos em maior escala.
- **Custo:** o frustum culling atua por grupo fundido (menos granular); o número de chamadas na vista aérea é 244 — aceitável na Iris Xe (60 FPS).

### D-020 — Texturas procedurais em vez de assets externos
- **Decisão:** 21 padrões em `DataTexture` 128²/256² (sRGB, repeat, mipmaps, anisotropia por preset) e letreiros em `CanvasTexture` 512×112 (fallback 4×4 em Node); propriedades físicas controladas por teste (roughness ≥ 0,12; metalness ≤ 0,55, exceto vidro/água/painel solar).
- **Motivo:** zero downloads/licenças, disco mínimo, resultados suficientes para o bairro; nenhum asset externo foi usado.

### D-021 — Sombras estáticas e presets gráficos sem reconstruir a cena
- **Decisão:** um único mapa de sombras direcional pré-calculado (`shadowMap.autoUpdate = false`, `needsUpdate = true` no arranque, na troca de preset e por `requestShadowRefresh()`); presets `low`/`medium`/`high` alteram pixel ratio efetivo (`min(devicePixelRatio, preset.pixelRatio)`), sombras (off / 1024 PCF / 2048 PCF soft), anisotropia e `foliageDetail`, sem recriar geometria ou materiais (`MaterialLibrary.setAnisotropy` só atualiza texturas existentes); `1/2/3` e `?quality=` em runtime.
- **Motivo:** custo de sombra praticamente nulo por frame e controlo imediato do custo de fragmentos; High não pressupõe GPU dedicada.
- **Limite conhecido:** objetos que se movam no futuro (NPCs/veículos) não projetarão sombra no mapa estático sem `requestShadowRefresh()` ou nova estratégia.

### D-022 — Oclusão da câmara: caixas só das paredes estruturais
- **Decisão:** `BuildingFactory` gera a caixa ocultadora a partir do footprint e altura total (`makeCameraBox`), sem varandas/beirados/alpendres; `resolveCameraOcclusion` usa padding 0,28 e margem 0,12 e puxa a câmara ao longo do raio alvo→câmara; 19 ocultadores = 11 edifícios + quiosque + 3 contentores + 3 bancas + fonte.
- **Motivo:** a versão inicial incluía o avanço da varanda (0,9 m) e fazia o alvo cair dentro da caixa insuflada quando o jogador se encostava a uma fachada (ex.: Mercearia Kiaxi, x = −32,15), colapsando a câmara em qualquer direção. Com as paredes estruturais, o alvo fica ≥ 0,07 m fora da caixa e a câmara só é puxada quando a parede está realmente entre ela e o jogador. Teste de regressão em `DistrictNavigation.test.ts`.
- **Limite conhecido:** encostado a uma parede e com a câmara forçada para o lado dela, a câmara fica junto ao alvo (sem fade do personagem nem desvio lateral).

### D-023 — Iluminação fixa de dia angolano, sem PMREM nem ciclo dia/noite
- **Decisão:** céu procedural em shader (domo de 300 m centrado na câmara), sol direcional (azimute 0,86; elevação 0,9; intensidade 2,55), ambiente 0,34, hemisférica 0,98, fog quente `0xe0d4bf` (78…265 m), tone mapping ACES, `cameraFar 560`; parâmetros centralizados em `LightingConfiguration` para futura hora do dia.
- **Motivo:** aspeto de dia seco e luminoso sem custo de PMREM/IBL nem complexidade de ciclo diurno (fora do âmbito do Stage 3).

### D-024 — Câmara de inspeção e helpers apenas em desenvolvimento
- **Decisão:** `Game` expõe `teleportPlayer`, `setCameraLook`, `setInspectCamera`, `clearInspectCamera`, `setQuality` e `getDebugState`; `main.ts` publica-os em `window.__ANGOLA_DEBUG__` só quando `import.meta.env.DEV`.
- **Motivo:** permitir validação funcional e capturas reais (vistas aéreas, fachadas, colisões, oclusão, presets) sem instrumentação no build de produção (confirmado: `undefined` no preview).

### D-025 — Capturas de validação em JPEG
- **Decisão:** converter as 20 capturas de `docs/screenshots/stage3/` de PNG para JPEG (qualidade 86) — ~17 MB → ~2,9 MB.
- **Motivo:** respeitar o limite de disco (~11 GB livres); as imagens são apenas evidência de QA e não são carregadas pelo jogo.
