# Roadmap — ANGOLA LIFE

## Stage 0 — Project Audit
- [x] Auditoria de ambiente
- [x] Verificação Node/npm/Git
- [x] Identificação de riscos
- [x] Plano Stage 1 proposto

## Stage 1 — Foundation (concluído; commit `d035d27`)
- [x] Projeto Vite + TypeScript criado
- [x] Dependências mínimas instaladas (three, vite, typescript, vitest, @types/three)
- [x] Estrutura base de pastas criada
- [x] WebGL capability check + erro legível
- [x] Cena/câmara/luz/chão
- [x] Loop de renderização
- [x] Resize handling
- [x] FPS monitor (dev-only)
- [x] Cleanup/dispose de recursos
- [x] Testes unitários básicos
- [x] Build/typecheck scripts
- [x] Documentação inicial atualizada
- [x] Vulnerabilidades npm audit resolvidas (upgrade compatível `vitest@4.1.12` → 0 vulnerabilidades)
- [x] Favicon adicionado (eliminado 404 de consola)

## Stage 2 — Player Foundation (concluído e aprovado)
- [x] Personagem procedural (cabeça, tronco, braços, pernas, ponto central, sombra de contacto)
- [x] Separação lógica de personagem vs renderização
- [x] Sistema de input (WASD, Shift, Espaço, multi-tecla, anti-repeat, blur/visibilidade)
- [x] Normalização de movimento diagonal
- [x] Movimento independente de FPS (delta time + integração trapezoidal)
- [x] Câmara de terceira pessoa (seguimento suave, rato, limites de pitch, distância/altura configuráveis)
- [x] Física cinemática (gravidade, salto, contacto com chão, limites da área, interface para motor futuro)
- [x] Animações procedurais (idle/walk/run/jump/fall)
- [x] Indicação discreta de controlos + FPS monitor dev-only
- [x] Testes unitários de lógica (39 novos testes)
- [x] Validação no browser (movimento, corrida, salto, câmara, blur, resize, limites)
- [x] Typecheck, testes e build de produção
- [x] Documentação atualizada

## Stage 3 — First City Block (aguarda aprovação)
- [ ] Ruas/passeios/edifícios/props
- [ ] Ambiente urbano inspirado em Luanda
- [ ] Otimização básica de cena

## Stage 4 — NPC and Interaction
- [ ] NPCs
- [ ] Deteção de interação
- [ ] Diálogo funcional

## Stage 5 — Gameplay Systems
- [ ] Wallet/economia
- [ ] Inventário
- [ ] Loja
- [ ] Emprego
- [ ] Missões/recompensas

## Stage 6 — Interface and Persistence
- [ ] Menu/HUD/UI de jogo
- [ ] Save/load com abstração de storage

## Stage 7 — Testing and MVP Release
- [ ] Testes funcionais/integração
- [ ] Performance pass
- [ ] Build de produção e documentação final MVP
