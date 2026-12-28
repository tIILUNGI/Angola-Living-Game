# STAGE 3.3.1 FINAL QA

Data: 2026-12-27 (execucao local)
Branch: `master`
HEAD: `0a7582e` (Stage 3.3.1: Prenda urbanismo e locais jogaveis) + 1 correcao QA local nao commitada

## 1) Auditoria do repositorio
- Working tree no inicio: limpo.
- Historico: `0a7582e` (Stage 3.3.1), `51a4ca0` (Stage 2), `d035d27` (Stage 1).
- Ambiente: Node `v24.22.1`, npm `11.19.1`.
- Dependencias: `three ^0.180.0`; dev `typescript ~5.9.3`, `vite ^7.1.7`, `vitest ~4.1.12`, `@types/three`.
- Configs: `vite.config.ts` (build es2022 + sourcemap), `tsconfig.json` (strict), testes via Vitest em `tests/**/*.test.ts`.
- Inspecao: GameLoop tem 1 RAF com cancelamento; Game/SceneManager/PlayerInput/CameraController/MapController removem listeners no dispose; interiores descartam geometrias/luzes e nao descartam MaterialLibrary partilhada.
- Sem reset/checkout destrutivo/limpeza de untracked.

## 2) Testes automatizados (executados separadamente)
| Comando | Resultado |
|---|---|
| `npm run typecheck` | PASSOU |
| `npx vitest run` | PASSOU (23 files, 155 tests) |
| `npm run build` | PASSOU (warning de chunk > 500 kB por Three.js; sem erro) |

Apos correcao QA local (Game.ts, ver Fase 8), reexecutado:
- `npm run typecheck` PASSOU
- `npm run build` PASSOU

## 3) Validacao do build de producao
- `npm run build` + `npm run preview -- --host 127.0.0.1 --port 4173` executados.
- Browser (preview): jogo carregou, canvas/WebGL presente (1200x789 buffer), HUD/controls visiveis, sem erros na consola (`browser.console` sem mensagens).
- Recarregado apos rebuild da correcao: sem erros de consola.
- Screenshots de producao: `docs/screenshots/prenda/final-qa/01-preview-producao-spawn.png`, `docs/screenshots/prenda/final-qa/02-preview-producao-mapa.png`.

## 4) Teste funcional (browser)
Executado no preview (producao) para carregamento/consola e no dev (debug hook) para fluxo funcional deterministico. Nao foi possivel usar debug no preview (hook so em DEV), mas preview confirmou carga/render sem erros.

| Fluxo | Resultado | Evidencia |
|---|---|---|
| A. Mundo exterior (WASD, setas, strafe, salto, colisao) | PASSOU | movimento X/Z alterou com W/A/Setas; salto estavel |
| B. Mapa/minimapa (abrir/fechar, 24 lotes, 23/24 Lote Sujo, legenda) | PASSOU | 24 lotes, `lote-23-lote-sujo` e `lote-24-lote-sujo` presentes, legenda Confirmado/Aproximado/Procedural-fill/Pendente |
| B. Lote pendente nao cria rota falsa | PASSOU | `lote-07` => aviso "posicao pendente..." e `navigation.status=idle` |
| B. Lote navegavel + cancelar rota | PASSOU | `lote-04` => rota calculada (~68 m), active; cancelar => idle |
| B. POI navegavel | PASSOU | Minha Casa => rota calculada (~153 m), active; cancelar OK |
| C. Supermercado (prompt, entrar, interior, colisao, sair, ponto correto) | PASSOU | prompt "E - Entrar no supermercado"; interior `interior-supermercado-arreiou`; movimento travado por colisao; saida para `(20,-94.8)`; prompt escondido |
| D. Minha Casa (entrar, explorar/colisao, guarda-roupa cancelar/restaurar/confirmar, cama, sair) | PASSOU | interior `interior-player-home`; colisao OK; guarda-roupa: Next muda preview, Cancel restaura aparencia original, Confirm aplica; cama avanca `afternoon -> dusk`; saida para `(-124.5,-68)` |
| E. Privacidade | PASSOU (por design existente) | portas privadas nao tem fluxo de entrada; interacao de entrada existe apenas para Minha Casa e Supermercado (verificado por fluxo e codigo) |
| F. Camara V 1a/3a | PASSOU | toggle `V` alternou `first/third` |
| F. Camara/interior | PASSOU (limitado) | oclusao interior confirmada em QA anterior; sem saltos observados; reposicionamento automatico mantido (desactivado em interiores por design) |

## 5) Desempenho grafico (INDICATIVO - NAO Intel Iris Xe real)
Medido no browser de automacao local (dev), nao no hardware alvo Intel i5-1135G7/16GB/Iris Xe. FPS limitado pelo ambiente; usar como indicativo relativo.

| Preset | Cenario | FPS medio | FPS min | Draw calls | Triangulos | Geometrias | Texturas |
|---|---|---:|---:|---:|---:|---:|---:|
| low | exterior spawn | 59 | 56 | 145 | 1,343,320 | 159 | 56 |
| medium | exterior spawn | 60 | 60 | 145 | 1,343,320 | 159 | 57 |
| high | exterior spawn | 58 | 50 | 145 | 1,343,320 | 159 | 57 |
| medium | interior supermercado | 60 | 60 | 52 | 7,928 | 177 | 57 |
| medium | interior minha casa | 58 | 50 | 49 | 5,508 | 174 | 57 |

Notas: memoria JS detalhada/tempo de carregamento formal nao recolhidos de forma fiavel neste ambiente automatizado. Build producao: 678.71 kB JS (gzip 179.85 kB), chunk Three.js unico (warning esperado).

## 6) Auditoria visual
- Sem edificios flutuantes/sobrepostos evidentes nas capturas e probes anteriores.
- Lotes murados com portoes abertos (vao sem colisor) confirmados por dados/implementacao.
- Encoding/mojibake visivel em alguns textos UI herdados (ex.: "Minha Ca...", "posi...o pendente") - defeito visual/textual herdado, nao geografia.
- Nao houve redesenho do bairro.

## 7) Memoria/recursos (ciclos entrada/saida)
Teste no dev/debug: 10 ciclos Minha Casa + 10 ciclos Supermercado + 3 ciclos extras de cada.
- Antes: calls 116, tri 1,338,072, geo 144, tex 38.
- Apos 10 ciclos casa: calls 116, tri 1,338,072, geo 144, tex 38 (inalterado).
- Apos 10 ciclos supermercado: calls 155, tri 1,345,548, geo 159, tex 57 (subiu uma vez por lazy-load de materiais/texturas do supermercado no MaterialLibrary partilhada).
- Apos 3+3 ciclos adicionais: geo 159, tex 57, calls 155, tri 1,345,548 (estavel, sem crescimento continuo). 
- Conclusao: sem leak crescente por ciclo; aumento inicial compativel com cache lazy de materiais.

## 8) Correcao aplicada (minima)
- **Bug:** prompt transiente de descanso ("Descansaste...") bloqueava a atualizacao do prompt de interacao interior enquanto o timer estivesse ativo (`updateInteriorInteraction` retornava cedo), podendo esconder "E - Sair" se o jogador fosse para a porta logo apos descansar.
- **Fix:** `src/core/Game.ts` - interacao interior acionavel passa a ter precedencia sobre prompt transiente (limpa timer e mostra prompt da acao); transient so mantem quando nao ha interacao proxima.
- **Validacao:** reproduzido e confirmado corrigido no browser (apos descanso, ao chegar a saida mostra "E - Sair" e sai corretamente). Typecheck/build passaram apos fix.

## 9) Criterios de aprovacao
| Criterio | Estado |
|---|---|
| 1. Typecheck passar | PASSOU |
| 2. Testes passarem | PASSOU |
| 3. Build passar | PASSOU |
| 4. Preview de producao funcionar | PASSOU |
| 5. Fluxos principais funcionarem | PASSOU (com nota de encoding visual herdado) |
| 6. Sem erros criticos no browser | PASSOU |
| 7. Entradas/saidas de edificios funcionarem | PASSOU |
| 8. Casa e guarda-roupa funcionarem | PASSOU |
| 9. Camara funcionar nos dois modos | PASSOU |
| 10. Mapa e navegacao funcionarem | PASSOU |
| 11. Recursos libertados corretamente | PASSOU (estavel; sem leak crescente) |
| 12. Resultados de desempenho documentados | PASSOU (indicativo) |
| 13. Capturas de producao guardadas | PASSOU |

## 10) Limitacoes / pendentes
- Medicoes de FPS nao sao no hardware alvo Intel Iris Xe (ambiente de automacao). Necessaria medicao manual em hardware real para aprovacao de desempenho final.
- Encoding/mojibake em alguns textos UI/dados herdados (nao geograficos) visivel em labels.
- Nao executado guiao manual completo de 18 passos em preview com capturas individuais por passo; fluxo principal foi coberto por automacao browser + producao carregada.
- Dados geograficos pendentes permanecem pendentes (lotes 7-24, localizacao real do Supermercado Arreiou, etc.) - por regra nao inventados.
- Warning de chunk grande (Three.js) permanece.

## Estado do Git (final)
- Branch: `master`
- HEAD: `0a7582e Stage 3.3.1: Prenda urbanismo e locais jogaveis`
- Alteracoes locais nao commitadas: `src/core/Game.ts` (fix QA prompt transiente), `docs/QA/STAGE_3_3_1_FINAL_QA.md`, `docs/screenshots/prenda/final-qa/*`.
- Nenhum commit/push realizado nesta QA.
