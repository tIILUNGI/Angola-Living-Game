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

## Stage 3 — First City Block: Bairro Nova Esperança (implementado; aguarda aprovação)
- [x] Plano urbanístico documentado antes da construção (`docs/STAGE_3_WORLD_DESIGN.md`) e dados declarativos (`src/data/world/bairro-nova-esperanca.ts`)
- [x] Sistema modular de ruas, passeios, lancis, sarjetas, cruzamentos e marcações (`RoadLayout`, `RoadSystem`)
- [x] 11 edifícios modulares e variados (A/B/C/D/E) com fachada em profundidade (`BuildingFactory`, `BuildingSystem`)
- [x] Largo da Esperança com fonte, bancos, plantadores, lanternas, árvores e quiosque
- [x] Mercado informal (3 bancas), 3 quintais murados com portões metálicos fechados
- [x] Elementos ambientais: 30 candeeiros, 7 postes + cabos aéreos, 3 contentores, 8 tampas, pilaretes, sarjetas, 37 árvores, 19 arbustos
- [x] Identidade angolana: rebocos coloridos, telha/zinco, betão à vista, caixas d'água, varandas, grades, letreiros fictícios
- [x] Materiais e texturas procedurais partilhados (`MaterialLibrary`, `StaticMeshBuilder`) — sem assets externos
- [x] Iluminação e atmosfera de dia angolano (`LightingSystem`: céu, sol, sombras estáticas, ambiente, hemisférica, fog)
- [x] Colisão do jogador com edifícios, muros, portões, props e limites + subida/descida de passeios (`StaticCollisionWorld`)
- [x] Oclusão da câmara por edifícios/props grandes (`CameraCollision`, integração no `CameraController`)
- [x] Presets gráficos Baixa/Média/Alta em runtime (teclas `1`/`2`/`3` e `?quality=`)
- [x] Otimização: geometria fundida por material, sombras estáticas, materiais/texturas reutilizados, dispose completo
- [x] Testes: 104 novos testes (total 149) — layout, ruas, edifícios, materiais, colisão, câmara, navegação no bairro, qualidade/iluminação, configuração
- [x] Validação no browser (60 FPS nos 3 presets em Intel Iris Xe) e 20 capturas reais em `docs/screenshots/stage3/`
- [x] Typecheck, testes, build de produção e documentação atualizada

## Stage 3.2 ? Prenda Expansion / Minimap / Navigation (implementado)
- [x] Expans?o visual do Prenda com proveni?ncia (procedural-fill)
- [x] Minimapa + mapa expandido (sele??o de destino)
- [x] Navega??o pedonal A*
- [x] Setas direcionais + bloqueio com mapa aberto
- [x] Evolu??o visual do personagem + landing
- [x] Testes/typecheck/build/valida??o browser

## Stage 4 — NPC and Interaction (não iniciado)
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
