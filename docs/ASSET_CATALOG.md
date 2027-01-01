# Asset Catalog — ANGOLA LIFE

## Estado atual (Stage 3)
**Nenhum asset 3D, textura, áudio ou modelo externo foi descarregado ou integrado.** Todo o bairro, materiais e letreiros são gerados proceduralmente em tempo de execução. Não há ficheiros em `public/assets/` (exceto o favicon).

## Política
- Apenas assets com licença verificada e origem documentada.
- Preferir GLB/GLTF otimizado.
- Registar fonte, licença, tamanho e uso.
- Sem downloads de assets nesta fase (restrição de disco/aprovação).
- Preferir procedural quando o resultado é suficiente (Stage 3).

## Assets utilizados (Stage 1 + Stage 2 + Stage 3)

| Asset | Tipo | Origem | Licença | Tamanho em disco | Notas |
|---|---|---|---|---|---|
| Plano de chão + grelha (Stage 1/2) | Geometria procedural | Runtime (Three.js) | — | 0 ficheiros | Substituído no Stage 3 pelo terreno do bairro |
| Personagem (`Player.ts`) | Geometria procedural | `src/player/Player.ts` | — | 0 ficheiros | 17 meshes (cápsulas, esferas, cilindros, caixas); materiais simples sem texturas |
| Sombra de contacto | Geometria procedural | `src/player/Player.ts` | — | 0 ficheiros | Círculo transparente |
| Favicon | SVG inline | `public/favicon.svg` | — | < 1 kB | Marca simples "A" |
| Terreno e remendos de solo | Geometria procedural + `DataTexture` | `WorldBuilder.ts`, `MaterialLibrary.ts` | — | 0 ficheiros | Base de terra 340 m + 9 remendos (terra batida, gravilha, relva) |
| Ruas, passeios, lancis, sarjetas, marcações | Geometria procedural | `RoadSystem.ts` + `DataTexture` | — | 0 ficheiros | Asfalto, painéis de betão, lancil, tinta branca/amarela |
| 11 edifícios | Geometria procedural + `DataTexture` | `BuildingFactory.ts` | — | 0 ficheiros | Rebocos, betão, telha, zinco, metal, vidro, madeira, cerâmica, toldos |
| Largo, mercado, quintais, mobiliário urbano | Geometria procedural + `DataTexture`/`CanvasTexture` | `PropSystem.ts` | — | 0 ficheiros | Fonte (água animada por shader simples), bancos, plantadores, quiosque, bancas, muros, portões, contentores, candeeiros, postes, cabos, tampas, pilaretes |
| Vegetação | Geometria procedural + `DataTexture` | `VegetationSystem.ts` | — | 0 ficheiros | 37 árvores (copas, fruta, palmeiras) e 19 arbustos |
| Letreiros (10) | `CanvasTexture` 512 × 112 (browser) / fallback 4 × 4 (Node) | `MaterialLibrary.ts` a partir de dados em `bairro-nova-esperanca.ts` | — | 0 ficheiros | Texto fictício desenhado com `fillText` + moldura; sem marcas reais |
| Capturas de validação (20) | Imagens do próprio jogo | `docs/screenshots/stage3/` | — | ~2–3 MB (JPEG) | Evidência de QA; não são carregadas pelo jogo |

## Texturas procedurais (`MaterialLibrary.patterns`)
21 padrões em `DataTexture` (128² ou 256², `SRGBColorSpace`, `RepeatWrapping`, mipmaps, anisotropia conforme preset): `plaster` (reboco), `concrete` (betão), `asphalt` (asfalto), `sidewalk` (laje de passeio), `plaza` (calçada à portuguesa), `plazaMosaic` (medalhão da fonte), `roofTile` (telha cerâmica), `roofZinc` (zinco), `wood` (madeira), `metal`, `fabric` (lona de toldo), `glass` (vidro), `ceramic`/`ceramicBlue` (cerâmica), `grass` (relva), `soil` (terra), `gravel` (gravilha), `water` (água), `bark` (casca), `corrugated` (chapa canelada), `solar` (painel solar).

## Materiais (`MaterialLibrary.palette`)
65 materiais de paleta (63 usados em malhas; 2 de reserva) + 10 materiais de letreiro (um por letreiro), definidos em `MaterialKeys.ts`: 9 rebocos (`plaster-*`), 3 betões (`concrete*`), 3 remates (`trim-*`), 3 coberturas (`roof-*`), 5 caixilharias (`frame-*`), 4 telas (`fabric-*`), 2 vidros (`glass`, `glass-light`), 4 metais (`metal-*`), 4 madeiras (`wood*`), 2 cerâmicas, 2 pinturas de piso, terreno (`dirt`, `gravel`, `soil`, `grass`), `water`, 2 pinturas rodoviárias (`paint-white`, `paint-yellow`), vegetação (`trunk`, `foliage*`, `shrub`, `flower-red`), `rubber`, `roof-deck`, 3 contentores, `lamp-glow`, `solar-panel`, `paint-red`. Propriedades físicas controladas por teste (roughness ≥ 0,12; metalness ≤ 0,55; apenas vidro/água/painel solar com brilho superior).

## Necessidades futuras (não implementadas)
- Personagem GLB + animações (walk/run/idle/jump)
- NPCs, veículos, interiores
- UI icons/áudio SFX (quando justificado)
- Eventual catálogo de texturas PBR externas com licença verificada (só com aprovação)
