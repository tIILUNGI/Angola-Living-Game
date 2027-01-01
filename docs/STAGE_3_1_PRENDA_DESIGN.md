# STAGE 3.1 — Prenda (primeira fatia jogável)

> Estado: **implementado como primeira fatia técnica/geográfica aproximada** (aguarda validação geográfica do responsável).
> Data: 2026-12-27.

## 1. Referências utilizadas
- Centro de referência fornecido: lat -8.8375454595, lon 13.2114978753 (Google Maps, 15z).
- OSM/Nominatim (público): Prenda (subúrbio, Luanda/Maianga), Hospital do Prenda (way 62372132, aprox. -8.8324045, 13.2243206, Rua Comandante Arguelles), Campo do Felício (way 61792184, aprox. -8.8452664, 13.2227626, Rua Sagrada Esperança) — confirmados por existência/posição pública aproximada.
- OSM/OpenAlfa: ruas listadas em Prenda (Rua Comandante Arguelles, Rua Sagrada Esperança, Rua dos Sertanejos, Rua dos Militares, Rua dos Mareantes, Rua dos Missionários, Rua da Flora, Rua da 8ª Esquadra, Rua Frederico Santos, Rua Unidade e Luta, Ruados Funantes, Rua Eng. Francisco Sande Lemos) e edifícios nomeados Lote 1–6 / Mesquita do Prenda próximos.
- Referências do responsável (imagens/mapa/conversa): Lotes 1–22, Lote 23 — Lote Sujo, Lote 24 — Lote Sujo, Lote 4 prioritário, Campo do Felício, Hospital do Prenda, Igreja Metodista da Redentor do Prenda, Posto 15, Rua do Pedrofo, Bangaçomo, Paixão, Rua Engenheiro Francisco Sales de Lemos, Supermercado Arreiou Prenda.

## 2. Área geográfica selecionada (primeira fatia)
- Fatia jogável: **480 × 480 m** (halfExtent 240), 1 unidade = 1 metro.
- Origem local aproximada (projeção equiretangular local): lat -8.8342, lon 13.2228 (cluster Hospital do Prenda / Lotes 1–6).
- Justificação: o centro de referência do utilizador e os POIs confirmados por OSM ficam separados por ~1.2–1.4 km; uma única fatia de 120 m era insuficiente e 320 m não cobria o cluster confirmado. 480 m permite ancorar Hospital do Prenda e o cluster de Lotes/Mesquita com margem, mantendo desempenho (Iris Xe). **Campo do Felício confirmado em OSM fica ~1.23 km a sul desta origem: catalogado, fora desta fatia.**

## 3. Ruas representadas (aproximadas, simplificadas axis-aligned)
| Rua | Estado | Representação |
|---|---|---|
| Rua Comandante Arguelles | confirmada OSM (primary) | E–W, z=-120, largura 10 m, passeios 2.2 m (simplificação) |
| Rua Engenheiro Francisco Sales de Lemos | grafia do responsável; OSM usa "Francisco Sande Lemos" | N–S, x=-40, largura 8 m (simplificação, grafia preservada como fornecida) |
| Rua dos Sertanejos | confirmada OSM | E–W, z=40, largura 7 m |
| Rua dos Militares | confirmada OSM | N–S, x=-150, largura 7 m |

Limitação: o motor de ruas atual suporta eixos N–S/E–W; o traçado real do Prenda é irregular. A rede é uma aproximação de primeira fatia, não levantamento topográfico.

## 4. Lotes identificados (estrutura de dados)
Todos os 24 lotes existem no catálogo (`LOT_CATALOG`, `src/data/world/prenda.ts`) com ID estável, nome, tipo e estado.
- **Lote 1–6**: `approximate` (existência confirmada em OSM/OpenAlfa; posições aproximadas no cluster; Lote 6 com coordenada pública Mapcarta). Representados como blocos residenciais na fatia.
- **Lote 7–22**: `pending` (referência do responsável; posição não confirmada). Catalogados, sem geometria inventada.
- **Lote 23 — Lote Sujo / Lote 24 — Lote Sujo**: `pending` (designação local confirmada pelo responsável; posição/natureza não confirmada). Catalogados.

## 5. Pontos de referência
| Referência | Estado | Na fatia? |
|---|---|---|
| Campo do Felício | confirmado OSM, posição conhecida | Não (fora da fatia; ~1.23 km sul) |
| Hospital do Prenda | confirmado OSM/Wikimapia/Waze | Sim (aproximado) |
| Igreja Metodista da Redentor do Prenda | pendente (nome preservado) | Não (catalogado) |
| Posto 15 | pendente | Não |
| Rua do Pedrofo | pendente | Não |
| Bangaçomo | pendente | Não |
| Paixão | pendente | Não |
| Lote 4 | referência prioritária | Sim (aproximado) |
| Rua Engenheiro Francisco Sales de Lemos | grafia pendente | Sim (aproximada) |
| Supermercado Arreiou Prenda | localização pendente | Sim (posição aproximada/marcador comercial) |
| Mesquita do Prenda | confirmada OSM | Sim (aproximada) |

## 6. Elementos ainda não confirmados
- Posições reais/limites dos lotes 1–24; natureza espacial dos dois “Lote Sujo”.
- Traçado real, larguras e perfis das ruas; becos/passagens; passeios reais.
- Localização exata de: Igreja Metodista da Redentor, Posto 15, Rua do Pedrofo, Bangaçomo, Paixão, Supermercado Arreiou.
- Grafia: “Sales de Lemos” vs “Sande Lemos”.
- Campo do Felício (confirmado mas fora da fatia): requer expansão do mapa ou fatia sul.
- Nomes de vias sem nome em OSM.

## 7. Decisões de modelação
- 1 u = 1 m; +X Este, -X Oeste, +Z Sul, -Z Norte.
- WorldBuilder tornado data-driven (ground patches por dados; halfExtent por `neighborhood.sizeMeters/2`; sem import fixo do bairro).
- Game usa spawn do `WorldData` construído.
- Ruas mantidas no sistema axis-aligned existente (limitação documentada); geometria fundida por material.
- Prenda representada com tipologias mistas (blocos de lotes, hospital, mesquita, comércio, casas), materiais/rebocos variados, muros não usados nesta fatia para evitar sobreposições.
- Nenhuma coordenada inventada para itens pendentes; catálogo explícito.

## 8. Dimensões e escala
- Distrito: 480×480 m. Jogador limitado a ±239.65 m.
- Spawn: (-40, 60) na Rua Eng. Francisco Sales de Lemos (aproximado).
- Câmera far: 900; fog 78–265 (herdada).

## 9. Limitações
- Não é levantamento topográfico; é primeira fatia aproximada ancorada a pontos OSM.
- Rede viária simplificada (eixos ortogonais). Necessita evolução para polilinhas/segmentos rotacionados para fidelidade real.
- Muitos lotes/POIs catalogados mas sem geometria (posição pendente).
- Campo do Felício fora da fatia.
- Sem NPCs, veículos, interiores, missões (fora de âmbito).
