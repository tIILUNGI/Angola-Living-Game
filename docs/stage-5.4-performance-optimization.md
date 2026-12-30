# STAGE 5.4 — Performance Audit & Optimization

## Resumo
Auditoria e otimização focada em gameplay (sem novas features). Foi identificado e corrigido um hotspot principal de render/GPU: refresh do shadow map em **todos os frames** durante o ciclo dia/noite. Foram também aplicadas otimizações seguras de CPU/alocações e as quality settings passaram a afetar simulação/render real.

## Baseline (antes das correções) — medido no mesmo ambiente/browser
Condições: jogo em idle, 12 NPCs ativos / 15 total, 3 veículos estacionados, `__ANGOLA_DEBUG__.getState()`/overlay instrumentado (FPS, frame ms, update, NPC, physics, render, draw calls, triângulos).

| Cenário | FPS avg | Frame ms | Update ms | NPC ms | Physics ms | Render ms | Draw calls | Triângulos |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| low-day | 59.0 | 16.67 | 2.83 | 0.27 | 1.70 | 7.50 | 765 | 1,635,732 |
| medium-day | 35.7 | 30.55 | 3.78 | 0.40 | 2.57 | 13.12 | 765 | 1,635,732 |
| high-day | 32.2 | 30.55 | 6.12 | 0.63 | 4.25 | 22.37 | 764 | 1,635,080 |
| medium-night | 34.7 | 30.55 | 4.98 | 0.52 | 3.60 | 20.53 | 750 | 1,629,495 |

Leitura: CPU (NPC/física/update) baixo em idle; custo dominante era render, com salto grande quando sombras estavam ativas.

## Causa principal (evidência)
- `src/environment/lighting/LightingSystem.ts`: `tick()` chamava `setHour()` em cada frame; `setHour()` chamava `applyHourLighting()`; `applyHourLighting()` terminava com `requestShadowRefresh()` sempre. Isso marcava `shadowMap.needsUpdate = true` a cada frame.
- `src/core/SceneManager.ts` já usa `shadowMap.autoUpdate = false` (shadow estático por design), mas o refresh por frame anulava esse benefício.
- Efeito observado: low (sem sombras) ~59 FPS; medium/high (sombras) ~32–36 FPS, com render ms muito maior.

## Otimizações aplicadas

### 1) Lighting/shadow (maior impacto)
- Shadow refresh passou a ser throttled: só quando o sol muda de forma significativa (~10 minutos de jogo) ou quando qualidade/hora é mudada explicitamente.
- Mantida atualização suave de cor do sol/céu/fog por frame (barata); apenas o refresh do shadow map foi limitado.

### 2) Quality settings reais (LOW/MEDIUM/HIGH)
`src/world/WorldConfiguration.ts` agora define parâmetros que afetam sistemas reais:
- LOW: pixelRatio 1, sombras off, `npcActiveRadius 28`, `npcMaxActive 8`, `npcFarUpdateInterval 0.35`, `maxNightLights 6`, `nightLightDistanceScale 0.7`.
- MEDIUM: pixelRatio 1, sombras PCF 1024, `npcActiveRadius 40`, `npcMaxActive 12`, `npcFarUpdateInterval 0.2`, `maxNightLights 12`, `nightLightDistanceScale 1`.
- HIGH: pixelRatio 1.5, sombras soft 2048, `npcActiveRadius 55`, `npcMaxActive 18`, `npcFarUpdateInterval 0.1`, `maxNightLights 12`, `nightLightDistanceScale 1`.

`Game.applyQualitySettings()` propaga qualidade para NPCs e luzes noturnas (`NPCManager.applyQuality`, `NightLights.applyQuality`, `StreetLamps.applyQuality`).

### 3) NPCs (CPU/alocações)
- `NPCManager.update()`: cache de `byId` (roster estático) em vez de `new Map` por frame.
- Lista de vizinhos construída apenas com NPCs ativos (não todos).
- NPCController já tinha sleep/LOD/far-update por distância; presets de qualidade agora controlam esses raios/intervalos.

### 4) Veículos (física desnecessária)
- `Vehicle.update()`: veículos estacionados/disabled totalmente estabilizados (`speed/yawRate/vx/vz ~ 0`) não simulam física nem sincronizam modelo a cada frame.

### 5) Luzes noturnas
- `StreetLamps`: culling por distância ao jogador com budget por qualidade (recalcula quando jogador move >6m ou 1s), evitando manter 34 point lights ativos em LOW.
- `NightLights`: aplica distance scale/max lights por qualidade.

### 6) Instrumentação de perf
- `PerfOverlay` + `Game.getDebugState().perf`: `fps`, `frameMs`, `updateMs`, `npcMs`, `physicsMs`, `renderMs`, draw calls, triângulos, geometrias, texturas, NPCs ativos/total.
- `GameLoop` mede update total por frame.

## Depois (medido após correções) — mesmo método
| Cenário | FPS avg | Frame ms | Update ms | NPC ms | Physics ms | Render ms | Draw calls | Triângulos | NPCs ativos |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| low-day | 60.0 | 16.65 | 1.28 | 0.20 | 0.10 | 5.82 | 664 | 1,597,334 | 1 |
| medium-day | 45.5 | 33.33* | 1.60 | 0.23 | 0.20 | 11.18 | 709 | 1,614,666 | 7 |
| high-day | 52.3 | 19.45 | 1.35 | 0.58 | 0.13 | 8.02 | 694 | 1,613,571 | 11 |
| medium-night | 42.0 | 44.45* | 1.25 | 0.20 | 0.18 | 7.35 | 660 | 1,601,540 | 7 |

\*Amostras pontuais com frame pacing/vsync/throttling do browser (33.33/44.45 ms) — o valor de render/update por frame continua útil; as comparações devem ser lidas junto com o baseline do mesmo ambiente.

## Comparação objetiva
- Principal ganho: remoção do refresh de shadow map por frame (causa confirmada por código + diferença low vs medium/high antes).
- Medium day: 35.7 FPS -> 45.5 FPS (amostra), render 13.12 ms -> 11.18 ms; CPU update 3.78 ms -> 1.60 ms.
- High day: 32.2 FPS -> 52.3 FPS (amostra), render 22.37 ms -> 8.02 ms.
- Low day: 59.0 -> 60.0 FPS (limite vsync/ambiente), render 7.50 -> 5.82 ms.
- Draw calls reduziram (~765 -> 660–709) por culling de luzes/ativação de NPCs por qualidade.

## O que não foi removido
- NPCs, rotinas, filas, grupos, actividades e reações a veículos preservados.
- Física/colisão/danos/áudio de veículos preservados.
- Identidade visual do Prenda preservada (ajustes de perf são por qualidade/distância/culling).

## Limitações / honestidade
- Medições feitas no ambiente browser automatizado disponível; não equivalem a benchmark em Iris Xe i5-1135G7. Em iGPU, os ganhos de shadow/point lights devem ser ainda mais relevantes.
- Algumas amostras mostram frame pacing irregular (33/44 ms), típico de throttling de tab/ambiente; não usei esses valores como "aprovação" absoluta.
- Não foi feita medição visual/FPS manual no hardware alvo pelo utilizador.
- Draw calls continuam altas (~660-710): otimização estrutural maior (instancing/merge de geometria estática) exigiria refactor mais invasivo e risco visual.

## Validação técnica
- `npx tsc --noEmit -p tsconfig.json`: PASS
- `npx vitest run tests/vehicles tests/npc/NPCVehicleReaction.test.ts`: PASS (5 files, 33 tests)
- `npm run build`: PASS

## Próximos passos recomendados (se ainda houver lentidão no Iris Xe)
- Medir no hardware alvo com overlay F4 (LOW/MEDIUM/HIGH, dia/noite, praça, condução).
- Reduzir draw calls com instancing/merge de props repetidos (candeeiros, árvores, mobiliário) — refactor controlado.
- Considerar reduzir resolução de sombra em MEDIUM para 512 e distância de sombra menor.
- Avaliar desativar luzes de candeeiros por distância também em HIGH durante condução rápida.
- Opcional: frustum/distance culling manual para grupos estáticos grandes (se profiling confirmar CPU/GPU).
