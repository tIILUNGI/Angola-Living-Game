# Stage 5.7.1 — Urban Ecosystem Completion & Integration (consolidated)

## 1. Auditoria / base preservada
- Reutilizados: `RoadGraph`/`NavigationManager`, `NPCManager`/`NPCController` (rotinas, filas, grupos, reações a veículos), `VehicleManager`/física/colisão, `WorldConfiguration` quality presets.
- Não foram movidos/reescritos lotes, edifícios ou estradas mapeadas.
- Sem commit/push. Sem reverter 5.2–5.7.

## 2. Trânsito urbano (consolidado)
`src/traffic/TrafficSystem.ts`
- Rotas no `RoadGraph` (ruas válidas do Prenda).
- Spawn/despawn por distância ao jogador (controlado por qualidade).
- Distância de segurança por comprimento/velocidade do veículo da frente.
- Travagem progressiva (aceleração/desaceleração separadas).
- Stop line antes da interseção (não no centro) com vermelho/amarelo.
- Paragem para veículo à frente e para peão/jogador à frente.
- Paragem para NPCs em estado de atravessamento (`isCrossing`) à frente.
- Paragens de serviço básicas para `taxi/wawa/bus` (rota/pontos de paragem), com tempo de paragem e cooldown.
- Recuperação de bloqueio/congestionamento: timeout -> reroute/despawn.
- Categorias: private, taxi, wawa, bus, truck (configs/físicas/visuais distintas). Moto base configurada (visual simplificado).

Limites: prioridade completa em cruzamentos não sinalizados e regras de cedência complexas ainda parciais; sem simulação de sentidos proibidos explícitos (grafo atual não modela mão única).

## 3. Semáforos e atravessamentos
`src/traffic/TrafficLightSystem.ts`
- Semáforos 3D movidos para canto/passeio (correção do bug "no meio da estrada").
- Fases NS/EW com amarelo e all-red.
- Sinais pedonais walk/wait por eixo.
- Passadeiras visuais adicionadas nas 4 aproximações das interseções controladas.

Limite: cobertura de subconjunto de interseções (6) para custo/controlabilidade.

## 4. Atravessamento pedonal (máquina de estados)
`src/npc/NPCController.ts`, `src/npc/NPCManager.ts`, `src/core/Game.ts`
- Overlay de crossing: `WalkingToCrossing -> WaitingForSignal -> CheckingTraffic -> Crossing -> ReachingSidewalk -> ResumingDestination`.
- Inicia perto de interseção sinalizada quando apropriado.
- Espera sinal pedonal; verifica veículos próximos antes de entrar.
- Conclui atravessia mesmo após mudança de fase (fail-safe por timeout).
- Retoma rotina/destino após chegar ao passeio.
- Interrompido com segurança por reação a veículo.

Limite: não cobre todos os casos urbanos possíveis (passadeiras sem semáforo com lógica dedicada, grupos sincronizados, animação específica de atravessamento dedicada).

## 5. Transportes coletivos / paragens
`src/traffic/TrafficSystem.ts`
- Paragens físicas simples no mundo (poste/sinal/abrigo/banco) para bus/wawa/táxi em locais públicos seguros aproximados.
- Veículos de transporte param nas paragens compatíveis e simulam embarque/saída com contadores `waiting` (básico).
- Rotas continuam no grafo; retomam após paragem.

Limite: sem passageiros NPC visuais embarcando fisicamente no veículo; sem UI de rotas/linhas; sem pickup do jogador.

## 6. Instituições / vida escolar (representação segura)
`src/npc/NPCSpawnCatalog.ts`
- NPCs representativos: polícia/patrulha, enfermeira/técnico (hospital), estudantes/professora (zona escolar simulada), residentes/trabalhadores existentes.
- Identidade visual básica por papel (uniforme escolar, roupa de saúde, patrulha).

Limite (intencional por segurança de mapa): **não** foram adicionados novos edifícios de escola/esquadra/banco/hospital extra para evitar sobreposição com lotes/edifícios/ruas já mapeados. Localizações físicas institucionais adicionais ficam pendentes de auditoria espacial fina.

## 7. Densidade e desempenho
`src/world/WorldConfiguration.ts`, `Game.ts`, `TrafficSystem`
- LOW/MEDIUM/HIGH afetam NPC active radius/max/far update, luzes noturnas e budget de tráfego (6/10/16).
- Tráfego pausa dentro de interiores.

Medição smoke browser (mesmo ambiente, debug; não hardware alvo):
| Cenário | FPS | Frame ms | Update ms | NPC ms | Render ms* | Draw calls | Tris | NPCs ativos | Tráfego |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| low-day | 43.0 | 20.02 | 16.44 | 0.44 | 385.62 | 1044 | 1,638,154 | 1 | 2.0 |
| medium-day | 39.2 | 26.74 | 16.54 | 0.46 | 1216.6 | 1089 | 1,655,486 | 7 | 2.4 |
| high-day | 36.8 | 29.96 | 17.84 | 0.86 | 802.12 | 898 | 1,637,148 | 11 | 3.4 |
| medium-night | 39.0 | 33.36 | 15.92 | 0.80 | 73.40 | 777 | 1,607,632 | 7 | 5.0 |

\*`renderMs` do overlay mostrou valores incoerentes com FPS/frameMs neste ambiente (provável artefacto de medição/vsync/GPU wait); usar FPS/frameMs + draw calls como referência principal.

## 8. Testes
- `npx tsc --noEmit -p tsconfig.json`: PASS
- `npx vitest run tests/traffic/TrafficLightSystem.test.ts tests/navigation/NavigationManager.test.ts`: PASS (2 files, 12 tests)
- `npm run build`: PASS
- Smoke browser (127.0.0.1:5175): boot OK, sem crash, semáforos/tráfego ativos. Screenshot: `docs/screenshots/prenda/stage-5-7-qa/traffic-571-smoke.png` (não inspeccionado visualmente pelo modelo).

## 9. Limitações reais (não declarar concluído)
- Embarque/desembarque físico visual de passageiros e rotas/linhas nomeadas em UI: parcial.
- Edifícios institucionais novos (escola/esquadra/banco/farmácia/hospital adicional): pendentes de colocação segura sem conflito.
- Prioridade/cedência total em cruzamentos não sinalizados e regras de faixa/manobra completas: parcial.
- Validação visual humana das screenshots e benchmark no i5-1135G7/Iris Xe: pendente.
- Draw calls subiram com tráfego/luzes/passadeiras/paragens; otimização estrutural adicional (instancing/merge) ainda recomendada.
