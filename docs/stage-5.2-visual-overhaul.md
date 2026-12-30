# STAGE 5.2 — Character & Vehicle Visual Realism Overhaul

Data: 2026-12-30
Base: `main` em `811dddc` (9 commits à frente de `origin/main`). **Sem commit nem push** — todas as alterações estão no working tree para revisão.
Âmbito: veículo, personagem principal, NPCs, materiais/texturas, LOD, testes e QA visual, preservando física, entrada/saída, HUD, câmaras, rotinas/personalidade de NPCs, personalização do jogador e interiores.

---

## A — Auditoria e estratégia

Problemas encontrados antes da subetapa B:

- **Veículo**: carroçaria formada por caixas/cápsulas, sem interior, sem luzes funcionais, sem vidros reais, rodas simples.
- **Personagem principal**: primitivas (cápsulas/caixas), sem rosto, cabelo, dedos, roupa com volume ou acessórios.
- **NPCs**: rig de cápsulas/caixas, materiais partilhados e aparência uniforme (praticamente todos com a mesma silhueta e as mesmas roupas).
- **Materiais**: sem mapas de textura, sem bump, sem emissivos controlados; aspecto “plástico”.
- **Restrições**: manter Three.js + TypeScript + Vite, sem engines/asset pipelines externos, sem dependências novas, desempenho para i5-1135G7 / Iris Xe / 16 GB.

Estratégia adotada (híbrida, sem assets externos):

1. Modelação procedural avançada com helpers geométricos reutilizáveis (loft, membros, RoundedBox, painéis, feixes, hastes).
2. PBR (`MeshStandardMaterial` / `MeshPhysicalMaterial` com clearcoat) + texturas processuais (`CanvasTexture` com cache e guarda para Node).
3. Rigs reutilizáveis com a mesma API pública (pivôs e métodos mantidos).
4. LOD por distância para NPCs e detalhe geométrico separado por níveis.
5. Nada de GLB/GLTF externo nesta etapa (sem licenças/ficheiros disponíveis); a arquitetura permite trocar depois.

---

## B — Veículo (`src/vehicles/rendering/VehicleModel.ts`)

Reescrita completa mantendo `setPose`, `animateWheels` e acrescentando `setLights` / `getLightState`:

- **Carroçaria**: perfil lateral extrudido com bevel; na revisão de QA foi dividido em **capô/frente sólidos + traseira sólida + duas paredes laterais finas**, deixando a cabina aberta (antes o deck prateado da carroçaria tapava o interior visto de dentro). Frisos cromados, vinco lateral, linhas de porta, puxadores, tampa de combustível, antena barbatana, soleira.
- **Greenhouse**: tejadilho, pilares A/B/C, barras de tejadilho, moldura cromada, vidros transparentes (`DoubleSide`), vidro traseiro, tejadilho panorâmico escuro, palas, espelho retrovisor interior, headliner.
- **Frente/traseira**: grelha com lâminas e emblema (textura), faróis LED com projetores e DRL, faróis de nevoeiro, entradas de ar, splitter, barra traseira com farolins de travão/stop, luz de marcha-atrás, difusor, escapes, matrículas `LD-52-09` (textura).
- **Interior**: tablier em pele, painel inferior, friso cromado, faixa de luz ambiente, saídas de ar, **ecrã de instrumentos digital** (`cluster()`: P R N D, velocidade, rpm) e **ecrã central** (`centerScreen()`: ANGOLA LIFE / Rádio Prenda / Luanda 24°C), volante em torus com raios e embrena que roda com `steerAngle * 2.6`, coluna e manetes, pedais, consola com seletor de mudanças e porta-copos, bancos dianteiros e banco traseiro em pele com **costuras amarelas** contrastantes e encostos de cabeça, cartões de porta com apoio de braço, puxador e altifalantes, luz de teto.
- **Rodas**: pneu com banda de rodagem (bump), aro, 10 raios, disco de travão e pinça; rotação e esterço das rodas dianteiras.
- **Luzes** (`setLights(nightFactor, braking, reversing)`): faróis, DRL, farolins, stop, marcha-atrás, ecrãs e luz interior com intensidades emissivas controladas; `Game.updateDriving` calcula `nightFactor`, travagem (travão de mão/travão/travar em movimento) e marcha-atrás; fora de condução as luzes ficam em modo estacionado.
- **Correções feitas durante o QA visual**:
  - Pintura por omissão passou de dourado baço para **prata** (`0xc3c8ce`) e metalness 0.7 → 0.42 / roughness 0.26 + clearcoat, para ler como sedan prateado de luxo.
  - Cabina aberta (ver acima) — antes o interior ficava submerso no sólido da carroçaria.
  - Ecrãs estavam enterrados atrás dos biséis e virados para o lado errado; reposicionados à frente da face do bisel, inclinação `rx 0.5`, `DoubleSide`.
  - Luz de cabina (`PointLight` quente, sem sombra) para o interior ser legível de dia e brilhar à noite.
  - Câmara cockpit: posição do condutor (x local +0.36, y 1.19, z −0.1) e ligeira descida do olhar (`eyeY − 1.2` a 10 m) para enquadrar volante, instrumentos e tablier.
  - Largura do tablier e cartões de porta ajustados à nova largura interior (~1,48 m).

## C — Personagem principal (`src/player/PlayerAvatar.ts`, `Player.ts`, `PlayerAppearance.ts`)

- Novo `PlayerAvatar.ts` (avatar procedural completo) e `Player.ts` reescrito mantendo a API (`setPoseOffsetY`, `getPoseOffsetY`, `setTransform`, `applyAppearance`, `getAppearance`, `dispose`, `object3D`, pivôs).
- **Corpo**: tronco por loft anatómico, pescoço, braços/antebraços por membros com volume, mãos com palma, polegar e 4 dedos, pernas/calças com costuras, botas de combate com atacadores e sola.
- **Cabeça**: crânio esculpido por loft, maçãs do rosto, orelhas, olhos com branco/íris/pupila/brilho/pálpebras, sobrancelhas, nariz (ponte, ponta, asas), lábios superior/inferior e linha da boca, barba/goatee/bigode, suíças.
- **Cabelo**: cabelo curto texturado com fade lateral e 26 cachos em `InstancedMesh`.
- **Vestuário e acessórios** (alinhado com as imagens de referência): t-shirt off-white, casaco escuro aberto com capuz, calças jeans, botas de combate, colar prateado, relógio, bolsa crossbody com alça.
- **Personalização**: `applyAppearance` recolore casaco (`shirtColor`), jeans (`pantsColor`) e botas (`shoesColor`) através de `shirtLayers` / `pantsLayers` / `shoeLayers`; 5 presets em `PlayerAppearance.ts` (Casual Verde, Urbano Escuro, Claro, Angola, Mostarda) e `DEFAULT_APPEARANCE` atualizado.

## D — NPCs e diversidade

- **`src/npc/NPCTypes.ts`**: `NPCAppearance` expandido apenas com campos opcionais (compatível com o legado): `hairStyle` (`short|buzz|afro|cap|braids|locs|bun|wrap|bald`), `outfit` (`tee|blouse|hoodie|jacket|dress|workwear`), `sleeves`, `bottoms` (`pants|jeans|shorts|skirt|capulana`), `silhouette`, `pattern` (`solid|stripe|capulana`), `facialHair`, `accessories` (`bag|cap|apron|glasses|headwrap|scarf|earrings|necklace|watch|bangles`), `ageGroup`, `build`.
- **`src/npc/NPCRig.ts`**: rig reescrito de raiz:
  - API pública mantida (`object3D`, `character`, `hips`, `torso`, `head`, `armL/R`, `legL/R`, `forearmL/R`, `shinL/R`, `propPhone/Book/Cup`, `setProp`, `setTransform`, `setPoseOffsetY`, `getPoseOffsetY`, `setVisible`, `dispose`).
  - Construção por pivô com coletor de partes e **merge por material** (geometrias não indexadas, só `position/normal/uv`), reduzindo o número de malhas por NPC.
  - Materiais por NPC (pele, pele escura, lábios, boca, cabelo, sobrancelha, camisa, sombra, acento, calças, calças sombra, sapatos, sola, estampado, escuro, metal, debruado, olhos, íris, pupila, lentes) com bump maps processuais (tecido, malha, ganga, pele, cabelo, couro).
  - Diversidade: silhuetas feminina/masculina/neutra e builds (slim/regular/stocky/curvy), roupas (t-shirt, blusa, hoodie, casaco aberto com fecho, vestido, farda de trabalho com bolsos), calças/jeans/shorts/saia/capulana com estampa de cera (`capulana(variant)`), padrões de risco, mangas curtas/compridas/nenhuma, penteados variados (curto, buzz com fade, afro, tranças, dreads/locs, apanhado, lenço/headwrap, careca, boné), barba/goatee/bigode, acessórios (óculos, brincos, colar, relógio, pulseiras, boné, lenço, bolsa, avental), sapatos com sola, atacadores e saltos.
  - Rostos: crânio por loft com variantes de largura de rosto/mandíbula, olhos, pálpebras, sobrancelhas, nariz, lábios, orelhas, cabelo e barba.
  - `setDetail('high'|'mid'|'low')` / `getDetail()`: grupos de detalhe (níveis 1 e 2) ocultados por distância; `dispose` liberta geometrias fundidas e materiais próprios do NPC.
- **`src/npc/NPCSpawnCatalog.ts`**: `VISUAL_OVERRIDES` com os 26 NPCs enriquecidos (silhueta, build, roupa, mangas, parte de baixo, padrão, penteado, barba, acessórios, faixa etária) sem alterar ids, spawns, rotinas, personalidades ou papéis.
- **`src/npc/NPCController.ts`**: LOD aplicado em `update()` — `high` até ~60% do `activeRadius`, `mid` até `activeRadius`, `low` além disso.

## E — Materiais, texturas, animações e otimização

- **`src/visual/VisualKit.ts`** (novo): `createLoftGeometry`, `createLimbGeometry`, `roundedBoxGeometry`, `sphereGeometry`, `capsuleGeometry`, `quadGeometry`, `pbrMaterial`, `createPane`, `addMesh`, `addBeam`, `addRod`, `shadeHex`, `mixHex`.
- **`src/visual/ProceduralTextures.ts`** (novo): `VisualTextures` com `fabricBump`, `knitBump`, `denimBump`, `leatherBump`, `skinBump`, `hairBump`, `tireBump`, `capulana(variant)` (5 paletas, `CAPULANA_VARIANT_COUNT`), `licensePlate`, `centerScreen`, `cluster`, `badge`, cache e **guarda Node** (devolve `null` sem `document`).
- Animações existentes preservadas (pivôs com os mesmos nomes/hierarquia); volante e rodas do carro animam com o estado de condução.
- LOD de NPCs (ver D) e materiais/geometrias partilhados vs. próprios com `dispose` correto.
- **Testes novos** (`tests/visual/VisualKit.test.ts`): loft fechado/aberto, membros, RoundedBox, cores, guarda Node das texturas, `VehicleModel` (corpo dividido, cabina aberta, ecrãs, luzes, pose/rodas/volante), catálogo NPC (26 ids únicos, todos enriquecidos, diversidade de outfits/penteados), rig NPC (merge, LOD, `setProp`, transform/pose, `dispose`).

## F — QA visual, integração e correções

Screenshots novas (inspecionadas via `read`, guardadas em `docs/screenshots/prenda/stage-5-2-qa/` — pasta não rastreada):

| Ficheiro | Conteúdo |
| --- | --- |
| `01-player-front-close-day.jpg` | Personagem principal, plano aproximado (rosto, cabelo, barba, colar, casaco, t-shirt, alça) |
| `02-player-full-body-day.jpg` | Personagem principal corpo inteiro (jeans, botas, bolsa, proporções) |
| `03-car-3q-front-day-silver.jpg` | Sedan prata 3/4 frente, dia (pintura, faróis, grelha, jantes, cabina aberta) |
| `04-cockpit-day-cluster-screen.jpg` | Vista cockpit dia: volante, tablier, cluster digital e ecrã central |
| `05-cockpit-night-cluster-screen.jpg` | Vista cockpit noite: ecrãs e luz de cabina |
| `06-car-night-front-headlights.jpg` | Carro à noite 3/4 frente: faróis acesos e luz no chão |
| `07-car-night-rear-taillights.jpg` | Carro à noite 3/4 traseira: farolins, matrícula, luz interior |
| `08-cockpit-before-open-cabin-fix.jpg` | Evidência do problema encontrado (cabina fechada / sem volante visível) |
| `09-settings-menu-fixed.jpg` | Menu de configurações aberto por clique real (após correção) |
| `10-expanded-map-fixed.jpg` | Mapa expandido aberto por clique no minimapa (após correção) |

Verificado em execução real (Vite, `window.__ANGOLA_DEBUG__`, teclado `E`/`V`, condução com `W`):

- Entrar no carro (`E`), alternar câmara (`V`), conduzir (física e câmara chase/cockpit), sair (`E`).
- Luzes noturnas (faróis, farolins, matrícula, luz de cabina) e ecrãs em dia/noite.
- Personagem principal e NPC de fundo no mundo.
- Menu de configurações, câmara por arrasto do rato e mapa expandido após as correções abaixo.

### Correções extra pedidas pelo utilizador (pré-existentes no `main`)

1. **Engrenagem das configurações não abria / menu inutilizável** — `.settings-gear`, `.settings-menu` e `.wardrobe` herdavam `pointer-events: none` de `#overlay-root`. Corrigido em `src/styles/main.css` (`pointer-events: auto`), engrenagem reposicionada (`left: 258px`; `246px` em ecrãs ≤ 800px) para não colidir com o HUD.
2. **Mapa não abria / câmara não rodava com o rato** — `MobileControls.maybeEnable` ativava os controlos táteis com `maxTouchPoints > 0` (também verdade em portáteis tácteis e no browser da app); a camada `.mobile-look` cobria 60% do ecrã e intercetava arrastos e cliques (incluindo o minimapa). Corrigido em `src/interface/MobileControls.ts` (só ativa com `(pointer: coarse)` e sem `(any-pointer: fine)`), `.game-map` com `z-index: 50` e `.map-expanded` com `z-index: 110`.
3. Verificação: clique real na engrenagem abre/fecha as configurações; arrastar no canvas roda a câmara (yaw 0 → −0.176); clique no minimapa abre o “Mapa do Prenda”.

## Validações

- `npm run typecheck`: **PASS**.
- `npm run test -- tests/visual tests/npc tests/player tests/vehicles`: **97 testes em 15 ficheiros**. Na execução em paralelo, `tests/npc/NPCGroupSystem.test.ts` falhou 1 vez (teste de simulação com formação aleatória de grupos, pré-existente); em execução isolada passa (1/1) e as restantes 9 suites relacionados passam (84/84).
- `npm run build`: **PASS** (`dist/assets/index-C2vtjq77.css` 16.39 kB, `index-BC-v4GYu.js` 946.58 kB / 256.89 kB gzip).

## Limitações conhecidas / próximos passos

- Sem aprovação visual final do utilizador; QA feito com screenshots em 1280 px e viewport 800×526, não em 1080p/4K.
- NPCs: não foi capturada uma screenshot dedicada de grupo de NPCs após a reescrita do rig (só um NPC de fundo visível nas capturas); falta QA visual aproximado de diversidade (penteados, capulanas, silhuetas) e possível afinação de proporções.
- O rig de NPC tem ~41 malhas visíveis em `high` por NPC (uma por material/pivô); o LOD reduz em `mid`/`low`, mas um benchmark de FPS fiável em Iris Xe ainda não foi medido (FPS observado no browser da app variou 11–42, não representativo).
- Validação mobile/touch física e multitouch real continua por fazer; a lógica tátil foi apenas ajustada na deteção.
- Sem benchmark de memória; sem code-splitting do bundle (aviso Vite >500 kB mantém-se).
- Nada foi commitado nem enviado para `origin`; as 3 pastas QA antigas continuam não rastreadas.
