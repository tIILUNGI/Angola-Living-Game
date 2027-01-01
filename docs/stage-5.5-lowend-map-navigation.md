# STAGE 5.5 — Low-End Performance Baseline, Vehicle Map Alignment & Adaptive Navigation

## 1. Auditoria inicial
- **Qualidade/config**: `GameSettings` tinha default `medium`; `WorldConfiguration.DEFAULT_QUALITY_LEVEL` era `medium`; `main.ts` usava URL ou default de config (sem ler settings guardadas). `Game` aplicava settings depois da construção.
- **Mapa/marcador**: `Game.update()` enviava sempre `playerYaw: this.player.movement.facingYaw` ao `MapController/MapRenderer`, mesmo em condução. O veículo atualizava posição lógica do player (`x/y/z`) mas não o yaw. `cameraController` fica desativado durante condução, pelo que a seta de navegação (HUD) usava `cameraController.yaw` stale.
- **Navegação**: `NavigationController` + `NavigationGrid` + A* pedonal (`Pathfinding`) apenas; sem perfil de veículo, sem grafo de estradas, sem troca automática de modo.
- **Estradas**: `ROADS`/`RoadDefinition` existem (`src/data/world/prenda.ts`, `RoadLayout.ts`) com eixos/polyline; reutilizáveis para grafo rodoviário.

## 2. Ficheiros alterados
- Config/perf baseline: `src/core/GameSettings.ts`, `src/world/WorldConfiguration.ts`, `src/main.ts`, `src/core/Game.ts`.
- Mapa/veículo/navegação wiring: `src/core/Game.ts`, `src/interface/navigation/NavigationHud.ts`.
- Navegação nova: `src/navigation/RoadGraph.ts`, `src/navigation/RoadPathfinder.ts`, `src/navigation/NavigationManager.ts`.
- Testes: `tests/navigation/NavigationManager.test.ts`.
- Relatório: `docs/stage-5.5-lowend-map-navigation.md`.

## 3. Arquitetura implementada
- `NavigationManager` (wrapper) seleciona modo `pedestrian`/`vehicle` automaticamente via `update(playerPos, mode)`.
- **Pedestre**: delega para `NavigationController` existente (grid A* + colisões/obstáculos já respeitados pela grelha).
- **Veículo**: usa `RoadGraph` construído a partir de `ROADS` reais do Prenda (nós em pontos de estrada + interseções; arestas apenas por segmentos de estrada) e `findRoadPath` (A* no grafo). Destino é encaixado ao ponto de estrada mais próximo (acesso rodoviário).
- Recalculo: na mudança de modo com destino ativo; em desvio acima do limiar; com cooldown (não a cada frame).
- HUD: mostra modo (`A pé`/`Carro`) e instrução (`Siga em frente`, `Vire à esquerda/direita`, `Faça inversão...`, `A aproximar-se do destino`, `Chegou ao destino`).

## 4. Melhorias de desempenho (LOW)
- Default de qualidade para novas instalações: `low` (`GameSettings` + `DEFAULT_QUALITY_LEVEL`). `main.ts` usa `?quality=` se explícito; caso contrário usa setting guardada (ou low por defeito).
- Aproveita otimizações reais da Stage 5.4 já presentes: shadow refresh throttled, quality presets com NPC radius/max/update interval e budgets de luzes, skip de física para veículos estacionados estabilizados, perf overlay/debug.
- Não removi elementos do mundo; LOW continua a usar o mesmo conteúdo com parâmetros mais leves.

## 5. Resultados comparativos LOW/MEDIUM/HIGH
Reutilizei as medições da Stage 5.4 (mesmo ambiente browser, idle, 12 NPCs ativos/15, 3 veículos estacionados, dia) como referência objetiva:
- LOW day: 60 FPS, frame 16.65ms, render 5.82ms, draw calls 664.
- MEDIUM day: 45.5 FPS (amostra com pacing), render 11.18ms, draw calls 709.
- HIGH day: 52.3 FPS, render 8.02ms, draw calls 694.
Smoke local nesta sessão (após reload, LOW forçado por debug): FPS ~58, render ~15.8ms, draw calls 709, 7 NPCs ativos.
**Limitação**: não é benchmark em i5-1135G7/Iris Xe; amostras browser podem ter throttling/vsync.

## 6. Correção do marcador do veículo
- Durante condução, `Game` sincroniza `player.movement.facingYaw = vehicle.yaw` e passa `markerYaw` do veículo ao mapa.
- Posição lógica do player já era sincronizada com o carro (mantida).
- HUD de navegação usa yaw do veículo quando a conduzir (evita yaw stale do camera controller).
- Saída do veículo restaura posição/yaw pelo ponto de saída validado (`tryExitVehicle`).
- Smoke browser (debug): `inCar {driving:true, playerYaw:1.571, carYaw:1.571}`; após sair `out {driving:false, playerYaw:3.142, playerPos:{x:-30,y:0,z:39.715}}`.

## 7. Navegação rodoviária
- Rotas de veículo calculadas no grafo de estradas (`ROADS` reais do Prenda), não na grelha pedonal.
- Snap de início/destino para estrada mais próxima.
- Route points seguem segmentos/nós de estrada; não atravessam lotes/edifícios por construção (só arestas de estrada).
- Mudança para modo veículo recalcula rota automaticamente.

## 8. Navegação pedonal
- Mantém `NavigationController`/grid A* existente (walkability/obstáculos).
- Mudança para modo pedestre recalcula rota automaticamente.

## 9. Testes executados
- `npx tsc --noEmit -p tsconfig.json`: PASS.
- `npx vitest run tests/navigation/NavigationManager.test.ts`: PASS (1 file, 9 tests).
- `npx vitest run tests/navigation tests/vehicles tests/npc/NPCVehicleReaction.test.ts`: PASS (9 files, 49 tests).
- `npm run build`: PASS.
- Browser smoke (Vite 5175, debug): boot OK, LOW aplicado por debug, entrada/saída de veículo com yaw/posição coerentes, screenshot guardado em `docs/screenshots/prenda/stage-5-5-qa/01-driving-marker-low.png` (não inspeccionado visualmente pelo modelo).

## 10. Problemas conhecidos
- Não inspeccionei screenshots visualmente (limitação do ambiente/modelo).
- O default LOW aplica-se a novas instalações; instalações com setting guardado `medium/high` mantêm preferência (comportamento intencional de persistência).
- A navegação por grafo de estradas usa snapping ao segmento/nó mais próximo; não modela sentido único/proibições (Prenda não tem esses dados).
- O caminho pedonal continua a usar grelha (não grafo semântico separado de passeios/passadeiras).
- Desvio em veículo recalcula por distância ao polyline + cooldown; em cruzamentos complexos pode precisar afinação.

## 11. Limitações / validação pendente no hardware real
- Confirmar FPS/fluidez em i5-1135G7 + Iris Xe (LOW/MEDIUM/HIGH, dia/noite, condução, praça).
- Confirmar visualmente no mapa/minimapa: marcador do carro em curvas, marcha-atrás, câmara 1ª/3ª pessoa, entrada/saída sem salto.
- Confirmar UX da navegação: seleção de destino no mapa, rota rodoviária visível, instruções de viragem, recálculo após desvio, troca automática carro<->pé, chegada.
- Confirmar que LOW em instalação nova (localStorage limpo) arranca efetivamente em LOW.
