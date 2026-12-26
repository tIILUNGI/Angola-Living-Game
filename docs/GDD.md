# GDD — ANGOLA LIFE (Resumo de trabalho)

## Visão
Simulador de vida em mundo aberto 3D inspirado na realidade urbana, social, económica e cultural de Angola. O jogador explora, interage, trabalha, ganha dinheiro e progride.

## Estado atual
- **Versão:** 0.2.0
- **Etapa:** Stage 2 — Player Foundation (concluído e aprovado)
- **Jogável:** núcleo de personagem/câmara/movimento funcional; ainda sem conteúdo de mundo ou sistemas de gameplay.

## MVP 0.1 (objetivo)
Loop mínimo jogável: entrar no jogo, explorar uma zona urbana pequena, falar com NPC, aceitar emprego, concluir atividade, receber dinheiro, comprar item e guardar progresso.

## Stage 1 (concluído)
- Cena 3D funcional (Three.js), câmara, iluminação, chão
- WebGL check com erro legível, resize, loop, FPS monitor (dev)
- Estrutura base de módulos, testes, documentação

## Stage 2 (implementado)
- Personagem procedural provisória (cabeça, tronco, braços, pernas, referência central)
- Controlos: WASD, Shift (correr), Espaço (saltar), rato (câmara)
- Movimento relativo à câmara, diagonal normalizado, independente de FPS
- Câmara de terceira pessoa com seguimento suave e limites verticais
- Física cinemática: gravidade, salto, aterragem, limites ±40 m
- Animação procedural: idle/walk/run/jump/fall
- Dica de controlos discreta; FPS monitor apenas em dev

## Próximas etapas
- Stage 3: primeiro bloco urbano (ruas, passeios, edifícios, props) inspirado em Luanda
- Stage 4: NPC + interação + diálogo
- Stage 5: economia/inventário/missões/emprego/loja
- Stage 6: UI completa + save/load
- Stage 7: testes, performance, build MVP

## Decisões de design (atuais)
- Web/Desktop browser, Three.js, TypeScript, Vite.
- Sem multiplayer no MVP.
- Persistência local abstraída no futuro (não implementada).
- Otimização para hardware modesto (iGPU, RAM limitada).
