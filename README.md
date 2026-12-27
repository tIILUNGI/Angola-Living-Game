# ANGOLA LIFE

Simulador de vida em mundo aberto 3D inspirado na realidade urbana, social, económica e cultural de Angola.

> Estado: **Stage 3.1 (Prenda — primeira fatia jogável aproximada) — implementado, a aguardar validação geográfica**.
> Versão `0.3.1`. O bairro anterior fictício ("Nova Esperança") foi substituído por uma primeira fatia de **Prenda, Luanda (480 × 480 m)** ancorada em referências OSM confirmadas (Hospital do Prenda, cluster Lotes 1–6, Mesquita do Prenda) e no catálogo de referências fornecidas pelo responsável.

## O que existe nesta versão (Stage 3.1)

- **Prenda (primeira fatia)** — distrito 480 × 480 m (1 unidade = 1 m), centrado aproximadamente no cluster Hospital do Prenda / Lotes 1–6.
- **Catálogo de dados** (`src/data/world/prenda.ts`): 24 lotes (Lote 1–22 + Lote 23 Lote Sujo + Lote 24 Lote Sujo) e referências/POIs/ruas com estado `confirmed/approximate/pending` e fonte/notas. Nenhuma coordenada inventada para itens pendentes.
- **Rede viária aproximada (axis-aligned, limitação documentada):** Rua Comandante Arguelles, Rua Eng. Francisco Sales de Lemos, Rua dos Sertanejos, Rua dos Militares.
- **Marcos construídos (aproximados):** Hospital do Prenda, Mesquita do Prenda, Supermercado Arreiou Prenda, Lote 4 (prioritário), Lotes 1–3,5,6, comércio local, casas.
- **Sistemas preservados:** jogador/controlos/câmara (Stage 2), colisão, oclusão de câmara, iluminação, presets Baixa/Média/Alta (`1/2/3`), materiais procedurais, `WorldBuilder` agora data-driven.
- **Fora desta fatia (catalogado):** Campo do Felício (confirmado OSM, ~1,23 km a sul da origem da fatia), Igreja Metodista da Redentor do Prenda, Posto 15, Rua do Pedrofo, Bangaçomo, Paixão e lotes 7–22/23/24 sem posição confirmada.

## Controlos

| Tecla | Ação |
|---|---|
| `W` `A` `S` `D` | Mover (relativo à câmara) |
| `Shift` | Correr |
| `Espaço` | Saltar |
| `1` `2` `3` | Gráficos: Baixa / Média / Alta |
| Rato (clique para capturar; `Esc` liberta) | Rodar câmara |
| Arrastar com botão esquerdo | Alternativa ao pointer lock |

## O que ainda não existe (intencionalmente)

- NPCs, veículos, trânsito, interiores, missões, economia, inventário, lojas funcionais, diálogos.
- Traçado viário real completo (motor atual suporta eixos ortogonais; evolução para polilinhas pendente).
- Posicionamento geográfico confirmado para todos os lotes/POIs.

## Scripts

```bash
npm install
npm run dev
npm run typecheck
npm run test
npm run build
```

## Estrutura (resumo)

```text
src/data/world/prenda.ts     # Catálogo + WorldData da primeira fatia do Prenda
src/world/WorldBuilder.ts     # Montagem data-driven do distrito
src/environment/              # roads/buildings/props/vegetation/materials/lighting
src/physics/                  # colisão + oclusão de câmara
src/player/                   # personagem/controlos/movimento
docs/STAGE_3_1_PRENDA_DESIGN.md
docs/PRENDA_WORLD_DESIGN.md   # planeamento preliminar (Fase C)
```

## Nota de desenvolvimento

Em dev: `window.__ANGOLA_DEBUG__.getState()/teleport()/setCameraLook()/setQuality()/inspectCamera()/clearInspectCamera()` (não exposto em produção).

## Documentação

- `docs/STAGE_3_1_PRENDA_DESIGN.md` (primeira fatia Prenda)
- `docs/PRENDA_WORLD_DESIGN.md` (planeamento)
- `docs/GDD.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/TESTING.md`, `docs/DECISIONS.md`, `docs/KNOWN_ISSUES.md`, `docs/CHANGELOG.md`, `docs/ASSET_CATALOG.md`
