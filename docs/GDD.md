# GDD — ANGOLA LIFE (Resumo de trabalho)

## Visão
Simulador de vida em mundo aberto 3D inspirado na realidade urbana, social, económica e cultural de Angola. O jogador explora, interage, trabalha, ganha dinheiro e progride.

## Estado atual
- **Versão:** 0.3.0
- **Etapa:** Stage 3 — First Urban Block: Bairro Nova Esperança (implementado, a aguardar aprovação)
- **Jogável:** personagem explorável num bairro urbano de 120 × 120 m com ruas, passeios, 11 edifícios, largo público, mercado, quintais murados e elementos ambientais. Ainda sem NPCs, veículos ou sistemas de gameplay.

## MVP 0.1 (objetivo)
Loop mínimo jogável: entrar no jogo, explorar uma zona urbana pequena, falar com NPC, aceitar emprego, concluir atividade, receber dinheiro, comprar item e guardar progresso.

## Stage 1 (concluído; commit `d035d27`)
- Cena 3D funcional (Three.js), câmara, iluminação, chão
- WebGL check com erro legível, resize, loop, FPS monitor (dev)
- Estrutura base de módulos, testes, documentação

## Stage 2 (concluído e aprovado; commit `51a4ca0`)
- Personagem procedural provisória (cabeça, tronco, braços, pernas, referência central)
- Controlos: WASD, Shift (correr), Espaço (saltar), rato (câmara)
- Movimento relativo à câmara, diagonal normalizado, independente de FPS
- Câmara de terceira pessoa com seguimento suave e limites verticais
- Física cinemática: gravidade, salto, aterragem, limites ±40 m
- Animação procedural: idle/walk/run/jump/fall
- Dica de controlos discreta; FPS monitor apenas em dev

## Stage 3 — Bairro Nova Esperança (implementado)
- **Escala e limites:** 120 × 120 m (X/Z ∈ [−60, +60]); 1 unidade = 1 m; mureta + grade perimetral; jogador limitado a ±59,65 m.
- **Identidade:** bairro misto fictício inspirado em Luanda — habitação a norte (casas de alvenaria com telha, prédios de apartamentos com varandas e caixas d'água, quintais murados), comércio de proximidade a sul (mercearia, padaria, farmácia, salão, oficina, café, quiosque, bancas), via principal a oeste e largo público no centro.
- **Ruas e passeios:** Avenida Principal (12 m, passeios 2,5 m), Rua dos Muceques (8 m, 2,2 m), Rua da Esperança e Rua do Comércio (8 m, 2,2 m); 4 cruzamentos; lancis de 0,18 m; passeios e praça a +0,14 m; marcações rodoviárias coerentes.
- **Edifícios (11):**
  - A — casa térrea: Casa da Dona Luzia (telhado de quatro águas, alpendre), Casa Esperança (telhado de zinco de duas águas, alpendre)
  - B — casa de 2 pisos: Casa dos Muceques (telhado de duas águas, varanda, contraventos)
  - C — apartamentos: Edifício Nova Esperança (5 pisos), Residencial Kaxito (3 pisos)
  - D — lojas: Farmácia Kissama, Salão Nzinga, Oficina Kubanza
  - E — mistos: Edifício Kiaxi — Mercearia Kiaxi (4 pisos, rés-do-chão comercial), Padaria Muxima (3 pisos + padaria), Café Semba (3 pisos + café)
- **Espaço público:** Largo da Esperança (`x −15,5…15,8`, `z −1,8…23,8`) com fonte circular, 4 bancos, 3 plantadores, 7 árvores e 4 lanternas; Quiosque da Praça.
- **Ambiente:** 30 candeeiros, 7 postes + 6 vãos de cabos aéreos, 37 árvores, 19 arbustos, 3 contentores, 3 bancas de mercado, 8 tampas de esgoto, pilaretes e sarjetas.
- **Materiais:** biblioteca procedural partilhada (asfalto, betão, rebocos, telha, zinco, metal, vidro, madeira, cerâmica, calçada, vegetação, água) — 65 materiais de paleta + 10 letreiros; sem assets externos.
- **Exploração:** o jogador caminha ruas e passeios (sobe/desce lancis), é bloqueado por edifícios, muros, portões, contentores, fonte, mobiliário e limites; a câmara não atravessa edifícios nem props grandes.
- **Atmosfera:** dia seco e luminoso angolano — céu em gradiente, sol alto, luz hemisférica, sombras estáticas, fog quente longínquo.
- **Presets gráficos:** Baixa / Média / Alta (teclas `1`/`2`/`3` ou `?quality=`), ajustáveis em runtime.

## Próximas etapas
- Stage 4: NPC + interação + diálogo (não iniciado)
- Stage 5: economia/inventário/missões/emprego/loja
- Stage 6: UI completa + save/load
- Stage 7: testes, performance, build MVP

## Decisões de design (atuais)
- Web/Desktop browser, Three.js, TypeScript, Vite.
- Sem multiplayer no MVP.
- Persistência local abstraída no futuro (não implementada).
- Otimização para hardware modesto (iGPU, RAM limitada).
- Mundo construído por módulos reutilizáveis e dados declarativos (ver `docs/STAGE_3_WORLD_DESIGN.md`), preparado para adicionar novos bairros/zonas sem reescrever o motor.
