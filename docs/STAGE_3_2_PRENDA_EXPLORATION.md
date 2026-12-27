# STAGE 3.2 — PRENDA: Expansão, Minimapa e Evolução do Personagem

Data: 2026-12-27 (implementação local)
Estado: **implementado e validado tecnicamente (build/testes/browser smoke)**. Pendente validação visual final do responsável.

## 1. Diagnóstico (antes)
- Prenda 480×480 m tinha apenas 14 edifícios (1,93% de footprint), 4 ruas axis-aligned, 13 árvores, 0 muros, grandes vazios (especialmente quadrantes Este-Sul e Oeste-Norte).
- Sem minimapa, sem navegação, sem destinos interativos.
- Personagem procedural funcional mas simples (sem antebraço/canela distintos, sem estado `landing`).
- Input suportava apenas WASD/Shift/Space.

## 2. Expansão do bairro
- Adicionados **95 edifícios de preenchimento procedural** (`provenance: procedural-fill`) com variação de tipologia, dimensões, materiais, telhados, varandas/grades/estendais e lojas de bairro fictícias. Total: **109 edifícios**.
- Mantidos e marcados como `approximate` os edifícios/referências existentes (Hospital do Prenda, Mesquita, Lotes 1–6, Supermercado Arreiou marcador aproximado, casas/comércios locais).
- Adicionadas árvores/arbustos/luzes/ground patches de preenchimento (vegetação e pátios). Rede viária mantida (4 eixos ortogonais existentes) por limitação do `RoadLayout/RoadSystem` (axis-aligned).
- **Distinção obrigatória preservada:** elementos `confirmed/approximate` vs `procedural-fill` no dataset; preenchimento não é apresentado como geografia real confirmada.
- Catálogo de lotes/landmarks preservado (24 lotes, 12 referências).

## 3. Minimapa e mapa expandido
- Minimapa 2D no canto superior direito (canvas, sem segunda cena 3D), estilo discreto, rotação por orientação do jogador.
- Mostra: ruas, passeios/quarteirões (footprints), praça, posição/orientação do jogador, destino, rota e POIs.
- Mapa expandido (tecla `M` ou clique no minimapa): zoom, pan (arrastar), seleção de POIs, clique no mapa para destino, cancelar navegação, fechar (`Esc`/botão).
- Enquanto o mapa expandido está aberto: movimento e look da câmara bloqueados; jogo não fica preso ao fechar.

## 4. Navegação pedonal
- Grelha de walkability (2 m) derivada de colisores estáticos (`StaticCollisionWorld` boxes/circles) + margem do jogador.
- A* (8 direções, sem corte diagonal por cantos bloqueados) + simplificação por linha de vista.
- Rota recalculada apenas quando destino muda ou jogador desvia (> limiar); não por frame.
- Estados: idle/active/arrived/blocked/cancelled. Chegada com indicação discreta no painel do mapa.
- POIs navegáveis apenas com localização disponível na fatia (Hospital, Mesquita, Supermercado Arreiou aproximado, Largo, Lotes 1–6). Lotes/POIs pendentes não são navegáveis.

## 5. Personagem
- Evolução visual procedural: proporções mais legíveis, tronco/quadris/ombros, braços com antebraço/mão, pernas com canela/pé/sapatilha, cabeça com olhos/sobrancelhas/orelhas/nariz/cabelo.
- Animação: `idle`, `walk`, `run`, `jump`, `fall`, `landing` (recuperação curta ao aterrar).
- Controlo de orientação/movimento preservado (câmara relativa, sem moonwalk).

## 6. Controlos
- Setas direcionais adicionadas como alternativa a WASD (combinação suportada, normalização diagonal mantida).
- `M` abre/fecha mapa. `Esc` fecha mapa.
- Limpeza de teclas em blur/visibilidade mantida. Movimento bloqueado com mapa aberto.

## 7. Validação
- `npm run typecheck`: PASS
- `npm run test`: PASS (19 ficheiros, 143 testes)
- `npm run build`: PASS (Vite; chunk Three.js grande, aviso conhecido)
- Smoke browser (dev): mapa abre/fecha, destino selecionado, rota ativa (`routePoints=3`), setas movem jogador, movimento bloqueado com mapa aberto.
- FPS observado (ambiente de captura browser/tool, não representativo de Iris Xe real): low ~21, medium ~39, high ~19 (captura automatizada). Necessário medir em máquina alvo.

## 8. Limitações
- Ruas ainda axis-aligned (limitação RoadLayout/RoadSystem); sem traçado curvo real.
- Preenchimento urbano é procedural/aproximado, não levantamento geográfico.
- Campo do Felício confirmado mas fora da fatia (não navegável nesta fatia).
- Lotes 7–22 e Lotes 23/24 (Lote Sujo) sem posição confirmada (não colocados/navegáveis).
- Personagem continua procedural (sem modelo GLTF externo).
- FPS baixo no ambiente de captura automatizada; validar em hardware real.
