# Asset Catalog — ANGOLA LIFE

## Estado atual
Nenhum asset 3D/áudio externo foi descarregado ou integrado (Stage 1 e Stage 2).

## Política
- Apenas assets com licença verificada e origem documentada.
- Preferir GLB/GLTF otimizado.
- Registar fonte, licença, tamanho e uso.
- Sem downloads de assets nesta fase (restrição de disco/aprovação).

## Assets utilizados (Stage 1 + Stage 2)
| Asset | Tipo | Origem | Licença | Tamanho | Notas |
|---|---|---|---|---|---|
| Plano de chão + grelha | Geometria procedural | Runtime (Three.js) | — | 0 ficheiros | `SceneManager` |
| Personagem placeholder | Geometria procedural | `src/player/Player.ts` | — | 0 ficheiros | 17 meshes (cápsulas, esferas, cilindros, caixas); materiais simples sem texturas |
| Sombra de contacto | Geometria procedural | `src/player/Player.ts` | — | 0 ficheiros | Círculo transparente |
| Favicon | SVG inline | `public/favicon.svg` | — | < 1 kB | Marca simples "A" |

## Personagem — estrutura do rig (para futura substituição por GLB)
- Raiz: `player-root` (ao nível do chão)
  - `player-character` (sobe com o salto): `player-leg-left`, `player-leg-right`, `player-upper-body` (tronco, cinto, fivela, pescoço, cabeça, cabelo, olhos, `player-arm-left`, `player-arm-right`), `player-reference-center`
  - Sombra de contacto (permanece no chão)

## Necessidades futuras (não implementadas)
- Personagem GLB + animações (walk/run/idle/jump)
- Módulos urbanos (edifícios, props, estrada)
- NPCs
- UI icons/audio SFX (quando justificado)
