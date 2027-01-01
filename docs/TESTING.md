# Testing — ANGOLA LIFE

## Configuração
- Runner: Vitest 4.1.12 (`npm run test`)
- Ambiente: `node` (sem DOM; materiais/letreiros usam fallback sem canvas)
- Typecheck: `npm run typecheck` (`tsc --noEmit`, strict, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `noUnusedLocals/Parameters`)
- Build: `npm run build` (`tsc --noEmit && vite build`)
- Sem Playwright nem dependências novas; validação visual feita no browser integrado do OpenCode (dev + preview de produção).

## Testes — estado atual (Stage 3, versão 0.3.0)

| Ficheiro | Testes | O que verifica |
|---|---|---|
| `tests/core/GameConfiguration.test.ts` | 6 | identidade/config (versão 0.3.0, halfExtent 60, cota do passeio/praça, fallback de cor/fog coerente com a iluminação, elevação do sol) |
| `tests/utils/WebGL.test.ts` | 3 | ausência de DOM, falha de contexto, sucesso com webgl2 |
| `tests/player/PlayerInput.test.ts` | 9 | teclas simultâneas, corrida, salto edge-triggered, auto-repeat, blur/visibilidade, dispose |
| `tests/player/PlayerMovement.test.ts` | 20 | normalização diagonal, direção relativa à câmara, aceleração, walk/run, independência de FPS, rotação, salto/gravidade/aterragem, anti-tunneling, limites |
| `tests/player/PlayerAnimation.test.ts` | 3 | mapeamento estado físico → animação e poses procedurais |
| `tests/world/CameraController.test.ts` | 6 | clamp de pitch, órbita por yaw/pitch, sensibilidade, limites, wrap de yaw |
| `tests/physics/StaticCollisionWorld.test.ts` | 18 | limites ±halfExtent e re-clamp, caixas AABB (frente, canto, deslize, dentro→fora), círculos (aproximação, canto, deslize), slot estreito intransponível, regiões de solo (subida, bordas inclusivas, altura máxima), registo de colisores de câmara |
| `tests/physics/CameraCollision.test.ts` | 14 | slab test (entrada/saída, padding, dentro→0), puxar câmara para antes da parede, ocultador mais próximo independente da ordem, raio preservado, falha lateral, integração com `CameraController` (ocultação, libertação, limite y ≥ 0,3, listeners removidos no dispose) |
| `tests/world/MaterialLibrary.test.ts` | 6 | cache de materiais/letreiros, 65 materiais de paleta dentro de limites físicos (roughness ≥ 0,12; metalness ≤ 0,55), texturas partilhadas/sRGB/anisotropia, dispose único e idempotente |
| `tests/world/WorldLayout.test.ts` | 18 | plano do bairro: 4 vias com larguras/passeios documentados, 4 cruzamentos, 11 edifícios dentro do distrito e sem sobreposições (edifícios, ruas, passeios, praça, mobiliário, árvores, contentores), 9 quarteirões ativos, limites ±60, spawn livre, identificadores únicos, letreiros fictícios, coerência com `STAGE_3_WORLD_DESIGN.md` |
| `tests/world/RoadSystem.test.ts` | 6 | geometria construída (asfalto, passeio, lancil + 2 grupos de marcações fundidos), regiões de solo de todos os passeios, marcações acima do asfalto e abaixo do passeio, eixo duplo amarelo só na Avenida, tracejados, passadeiras/linhas de paragem nos 4 cruzamentos, marcações só sobre asfalto e fora do núcleo dos cruzamentos |
| `tests/world/BuildingSystem.test.ts` | 9 | 11 edifícios, cobertura dos tipos A/B/C/D/E, variedade (≥8 rebocos, 3 tipos de cobertura, ≥3 materiais de cobertura, ≥3 caixilharias, ≥5 larguras, ≥8 combinações de altura, ≥8 footprints, 11 assinaturas geométricas únicas), letreiros únicos/legíveis/sem marcas reais, detalhes arquitetónicos, posicionamento e geometria dentro do footprint (+2,0 m de beirais), caixa de câmara = paredes estruturais + altura total, reutilização de materiais |
| `tests/world/WorldBuilder.test.ts` | 8 | identidade e contagens reais; modelo de colisão coerente (11 edifícios + props + 37 troncos; círculo por árvore; ocultadores de câmara); praça/fonte/mercado; distrito dentro de ±62 m; materiais só da biblioteca; dispose de geometrias uma única vez; construção determinística (2 builds iguais) |
| `tests/world/DistrictNavigation.test.ts` | 15 | **integração real** com o mundo construído: spawn livre e caminhada para norte; avenida sul; subida de passeio (y 0 → 0,14, sem frames no ar); descida de passeio (0,14 → 0); passeio nascente completo da Avenida; lazer na praça; bloqueio na fachada da Mercearia Kiaxi (x = −32,15); bloqueio em fachada residencial a correr (sem tunneling); bloqueio em muro e portão fechado; bloqueio no contentor; bloqueio na fonte (raio 2,75 + 0,35); limites ±59,65; câmara puxada para antes da fachada; **câmara não colapsa com o jogador encostado a fachada com varandas**; 19 ocultadores, todos volumes grandes (edifícios, quiosque, contentores, bancas, fonte) |
| `tests/world/QualityAndLighting.test.ts` | 8 | presets low/medium/high (default medium, custo monótono, high ≤ 2 px ratio, medium ≤ 1,25, low sem sombras, fog em todos), parser `?quality=` tolerante, teclas 1/2/3, direção do sol normalizada, instalação de céu/ambiente/hemisférica/sol/fog/sombras estáticas, aplicação de presets (shadow map 512/1024/2048, tipos basic/pcf/soft, refresh de sombra), céu centrado na câmara e dispose |

**Total: 15 ficheiros, 149 testes** (45 do Stage 2 + 104 novos no Stage 3; os 6 testes de configuração incluem 4 atualizados e 2 novos).

## Resultados executados (Stage 3, 2026-12-26)

- `npm run typecheck` — **passou** (0 erros).
- `npm run test` — **15 ficheiros, 149 testes, 149 passaram** (Vitest 4.1.12, ~2,9–3,2 s).
- `npm run build` — **passou** (Vite 7.3.8, 1,84 s):
  - `dist/index.html` 0,87 kB (gzip 0,47 kB)
  - `dist/assets/index-*.css` 2,49 kB (gzip 1,03 kB)
  - `dist/assets/index-*.js` 589,43 kB (gzip 154,55 kB; sourcemap 3 145,53 kB) — aviso de chunk > 500 kB (Three.js), não é erro.
- `npm run preview` (build de produção) — página abre em `http://127.0.0.1:4173/` com título `ANGOLA LIFE`, cena renderizada, dica de controlos visível, `window.__ANGOLA_DEBUG__` ausente (`undefined`) e **0 erros / 0 avisos** na consola.
- Sem novas dependências; `npm audit` não foi reexecutado (lockfile só alterado na versão do projeto).

## Validação funcional no browser (dev e preview, sem Playwright)
Browser integrado do OpenCode (Chromium 158), `http://127.0.0.1:5173/?quality=medium` (Vite dev) e `http://127.0.0.1:4173/` (preview), viewport 1200×789 px de captura (CSS 800×526, DPR 1,5), GPU real **Intel Iris Xe Graphics** via ANGLE/D3D11.

| Critério | Resultado observado |
|---|---|
| Arranque sem erros | consola sem erros/avisos em dev e em produção |
| Spawn | jogador em `(−24, 0, 12)`, `grounded: true`, câmara `yaw 0` atrás do personagem; rua livre |
| Estado de debug | `version: "0.3.0"`, `quality.level: "medium"`, `world.colliderCount: 123`, `render` presente |
| Caminhar (W) contra fachada | início `(−30,3; 0,14; −28,6)`, câmara em `yaw π/2`; 2,0 s de W → jogador para em `x = −32,15` (fachada em −32,5 + raio 0,35), `grounded: true`, `horizontalSpeed ≈ 0`, câmara em `x = −26,25`, `occluded: false` |
| Câmara puxada (oclusão) | ainda encostado à fachada, câmara rodada para o lado da parede (`yaw −π/2`): câmara em `x = −32,15` (nunca além da fachada −32,5), `occluded: true`; um passo atrás (`x = −31,0`, pitch 0,3): câmara em `x = −32,11`, `y = 2,14`, à frente da parede, `occluded: true` |
| Câmara liberta | câmara de volta ao lado da avenida (`yaw π/2`): `x = −26,25`, `y = 3,51`, `occluded: false` |
| Troca de qualidade por teclado | `Digit1` → `low` ("Baixa"), `Digit2` → `medium` ("Média"), `Digit3` → `high` ("Alta"); a dica de controlos atualiza o nome do preset; cena continua a 60 FPS |
| Passeios e lancis (teste de integração) | subida 0 → 0,14 m sem frames no ar; descida 0,14 → 0 sem queda; 4,0 s de caminhada no passeio nascente dentro da faixa |
| Colisões (testes de integração) | fachadas, muro/portão, contentor, fonte e limites ±59,65 bloqueiam sem tunneling nem atravessamento |
| Preview de produção | título `ANGOLA LIFE`, `__ANGOLA_DEBUG__` indefinido, 0 erros/avisos |

### Desempenho medido (máquina real, Intel Iris Xe, 16 GB RAM)

FPS lido do monitor de desenvolvimento (`requestAnimationFrame`, limitado por vsync a 60 Hz) em amostras de 1 s após 1,5 s de estabilização. O mesmo hardware e browser para todos os presets.

| Preset | Resolução efetiva (pixel ratio) | Sombras | Vista | FPS (4 amostras) | Frame | `renderer.info` (calls / triângulos / geometrias / texturas) |
|---|---|---|---|---|---|---|
| Baixa | 800×526 (1,0) | desligadas | spawn / avenida | 60, 60, 60, 60 | 16,6–16,7 ms | 136 / 181 812 / 239 / 31 |
| Baixa | 800×526 (1,0) | desligadas | aérea (todo o bairro) | 60 | 16,6 ms | 244 / 208 358 / 239 / 31 |
| Média | 1000×657 (1,25) | 1024 PCF | spawn / avenida | 60, 60, 60, 60 | 16,7 ms | 136 / 181 812 / 239 / 32 |
| Média | 1000×657 (1,25) | 1024 PCF | aérea (todo o bairro) | 60 | 16,7 ms | 244 / 208 358 / 239 / 32 |
| Alta | 1200×789 (1,5 = DPR do ecrã; limite 2) | 2048 PCF soft | spawn / avenida | 60, 60, 60, 60 | 16,7 ms | 136 / 181 812 / 239 / 32 |
| Alta | 1200×789 (1,5) | 2048 PCF soft | aérea (todo o bairro) | 60 | 16,7 ms | 244 / 208 358 / 239 / 32 |

- **60 FPS em todos os presets** (limitado por vsync; o tempo de frame manteve-se em 16,6–16,7 ms, sem quedas visíveis). A vista aérea é o pior caso de chamadas de desenho (244).
- **Memória (JS heap, `performance.memory`, preset Alto, vista de spawn):** `usedJSHeapSize ≈ 35,7 MB` (34,1 MiB), `totalJSHeapSize ≈ 70,1 MB` (66,8 MiB). Não inclui VRAM de texturas/geometrias nem memória do processo GPU; não foi medida VRAM dedicada.
- **Construção do mundo (Node/Vitest):** 205 068 triângulos, 225 malhas + 1 objeto de linhas (`drawCallEstimate 226`), 73 materiais (63 de paleta em uso + 10 letreiros), 31 texturas (21 padrões + 10 letreiros), 123 colisores (42 AABB + 81 círculos; 11 edifícios + 75 props + 37 troncos), 19 ocultadores de câmara, 41 regiões de solo; tempo de construção ~350–510 ms (varia por execução).
- 32 texturas em `renderer.info` em Medium/High = 31 da biblioteca + 1 mapa de sombras.

## Capturas reais (validação visual)
Guardadas em `docs/screenshots/stage3/` (JPEG, 1200×789, 20 imagens, ~2,9 MB). Todas são capturas do jogo em execução, obtidas pelo browser integrado; as vistas aéreas e a do Edifício Nova Esperança usam a câmara de inspeção de desenvolvimento (`inspectCamera`), as restantes usam a câmara de terceira pessoa do jogo.

| Ficheiro | Conteúdo |
|---|---|
| `01-overview-aerial.jpg` | Vista aérea do bairro (preset Médio) |
| `02-character-spawn.jpg` | Personagem no spawn, Avenida Principal para norte |
| `03-avenida-principal.jpg` | Avenida Principal (12 m) com eixo duplo, tracejados, passadeira e lancis |
| `04-intersection.jpg` | Cruzamento Avenida Principal × Rua da Esperança |
| `05-largo-esperanca.jpg` | Largo da Esperança: calçada, fonte, bancos, plantadores, lanternas, quiosque |
| `06-residential-casa-muceques.jpg` | Casa dos Muceques (2 pisos, varanda, telhado de duas águas) e muro/portão |
| `07-residential-casa-dona-luzia.jpg` | Casa da Dona Luzia (térrea, telhado de quatro águas, alpendre) |
| `08-residential-nova-esperanca.jpg` | Edifício Nova Esperança (5 pisos, varandas, caixa d'água) |
| `09-commercial-mercearia-kiaxi.jpg` | Mercearia Kiaxi (letreiro, toldos, montra, varanda) |
| `10-commercial-cafe-semba.jpg` | Café Semba e, ao fundo, Farmácia Kissama |
| `11-commercial-oficina-kubanza.jpg` | Oficina Kubanza (betão à vista, letreiro, quintal) |
| `12-market-stalls.jpg` | Bancas de mercado do quarteirão sul |
| `13-rua-dos-muceques-cables.jpg` | Rua dos Muceques com postes e cabos aéreos, Salão Nzinga |
| `14-passeio-e-largo.jpg` | Passeio nascente da Avenida e transição para o largo |
| `15-quintal-gate.jpg` | Quintal murado com portão metálico fechado |
| `16-collision-facade-blocked.jpg` | Jogador bloqueado contra a montra da Mercearia Kiaxi (x = −32,15) |
| `17-camera-occlusion-pulled-in.jpg` | Câmara puxada para antes da fachada (um passo atrás, `occluded: true`) |
| `18-camera-occlusion-free.jpg` | Câmara de volta à distância normal na avenida (`occluded: false`) |
| `19-quality-low.jpg` | Preset Baixo (sem sombras, 800×526) |
| `20-quality-high.jpg` | Preset Alto (sombras 2048 soft, 1200×789) |

## Verificação Stage 2 (histórico, mantida)
Os 45 testes do Stage 2 continuam a passar sem alterações de comportamento (o `PlayerMovement` recebeu apenas a extensão compatível de cota de solo). Validação de movimento, corrida, salto, câmara, blur, resize e limites ±40 m descrita no relatório do Stage 2.

## Não coberto automaticamente
- Testes E2E Playwright (não instalado por restrição de dependências).
- Medição de VRAM, GPU time e frametimes percentis (apenas FPS médio do monitor e `renderer.info`).
- Testes de áudio, toque, gamepad, Pointer Lock real em ecrã inteiro.
- `foliageDetail` do preset gráfico ainda não é consumido pela vegetação (geometria fundida única); está registado em `KNOWN_ISSUES.md`.
