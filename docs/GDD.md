# GDD — ANGOLA LIFE (Resumo de trabalho)

## Visão
Simulador de vida em mundo aberto 3D inspirado na realidade urbana, social, económica e cultural de Angola. O jogador explora, interage, trabalha, ganha dinheiro e progride.

## Estado atual
- **Versão:** 0.1.0
- **Etapa:** Stage 1 — Foundation
- **Jogável:** ainda não (apenas fundação técnica 3D)

## MVP 0.1 (objetivo)
Loop mínimo jogável: entrar no jogo, explorar uma zona urbana pequena, falar com NPC, aceitar emprego, concluir atividade, receber dinheiro, comprar item e guardar progresso.

## Stage 1 (implementado)
- Cena 3D funcional (Three.js)
- Câmara, iluminação, chão
- WebGL check com erro legível
- Resize + loop + FPS monitor (dev)
- Estrutura base de módulos

## Próximas etapas (resumo)
- Stage 2: jogador (movimento, câmara 3ª pessoa, colisões básicas)
- Stage 3: bloco urbano inspirado em Luanda
- Stage 4: NPC + interação + diálogo
- Stage 5: economia/inventário/missões/emprego/loja
- Stage 6: UI completa + save/load
- Stage 7: testes, performance, build MVP

## Decisões de design (atuais)
- Web/Desktop browser, Three.js, TypeScript, Vite.
- Sem multiplayer no MVP.
- Persistência local abstraída no futuro (não implementada no Stage 1).
- Otimização para hardware modesto (iGPU, RAM limitada).
