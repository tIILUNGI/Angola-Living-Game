# Stage 5.7 — Living Angola Urban Ecosystem (Integrated Foundation)

## 1. Auditoria inicial
- **NPCs**: `NPCManager`/`NPCController`/`NPCSpawnCatalog`/`NPCQueueSystem`/`NPCActivityPoints` já suportavam rotinas, filas, grupos, atividades, reações a veículos e perfis de densidade. Reutilizados; sem duplicação.
- **Veículos**: `VehicleManager`/`Vehicle`/`VehiclePhysics`/`VehicleCollision`/`VehicleConfig` suportavam física, danos, OBB e 3 categorias (sedan/SUV/sports). Estendidos por categoria/configuração.
- **Navegação/estradas**: `RoadGraph`/`NavigationManager` já construídos a partir de `ROADS` reais do Prenda. Reutilizados para rotas de tráfego autónomo.
- **Qualidade**: presets LOW/MEDIUM/HIGH reais (render/NPC/luzes) em `WorldConfiguration`/`Game`. Estendidos para tráfego.
- **Mundo**: edifícios/lotes/estradas/passeios preservados; Hospital do Prenda já existia. Não foram movidos lotes/edifícios.

## 2. Sistemas implementados (integrados)
- **Semáforos 3D + controlador de fases** (`src/traffic/TrafficLightSystem.ts`): interseções detectadas a partir de nós cruzados do `RoadGraph` (grau >=3 com eixos NS/EW), controlador por fases (`ns-green/yellow/all-red/ew-green/yellow/all-red`), luzes veiculares e sinal pedonal simplificado, API de estado para veículos/NPCs.
- **Tráfego autónomo** (`src/traffic/TrafficSystem.ts`): spawn/despawn controlado por distância ao jogador (sem pop-in próximo), rotas no grafo rodoviário, avanço cinemático ao longo da rota, paragem por semáforo vermelho/amarelo perto da interseção, car-following simples, paragem perante jogador à frente, budgets por qualidade, categorias mistas.
- **Integração Game** (`src/core/Game.ts`): update de semáforos/tráfego, obstáculos de tráfego passados à física do veículo do jogador, ameaças de tráfego passadas às reações de NPCs, aplicação de qualidade ao tráfego, debug state de tráfego.
- **Reação pedonal a cruzamento** (`src/npc/NPCController.ts` + `Game.ts`): espera simples (`holdForCrossing`) quando NPC ativo está perto de interseção sinalizada com pedonal em espera.
- **Navegação/mapa/veículo**: preservados (Stage 5.5), sem regressão de build.

## 3. Categorias de veículos
Configs adicionadas em `src/vehicles/config/DefaultVehicles.ts` + defaults em `src/vehicles/config/VehicleConfig.ts`:
- `compact-sedan` (particular)
- `urban-suv` (particular)
- `street-sports` (particular)
- `taxi-sedan` (táxi, azul claro, sinal de teto)
- `wawa-minibus` (minibus coletivo, faixas/caixa de teto)
- `city-bus` (autocarro, caixa alta, banda/destino)
- `delivery-truck` (camião de entrega, caixa de carga)
- `moto-125` (base/config preparada; visual simplificado)

Cada categoria tem dimensões/massa/potência/velocidade/travagem/aderência/força estrutural próprios na config. O `VehicleModel` recebeu add-ons visuais por categoria (taxi/wawa/bus/truck/moto) sem reescrever o modelo base.

## 4. Sistema de trânsito
- Circulação por nós/arestas do `RoadGraph` (ruas reais do Prenda).
- Rotas aleatórias determinísticas por seed local.
- Respeito básico a semáforos (stop line aproximada por distância à interseção).
- Paragem para veículo à frente e para jogador à frente.
- Despawn quando longe do jogador; spawn intervalado.
- Não entra em passeios/interiores por construção (grafo de estradas).

## 5. Sistema de semáforos
- 6 interseções selecionadas (espalhadas) no smoke test.
- Fases veiculares NS/EW com amarelo e all-red.
- Sinal pedonal walk/wait derivado da fase.
- Visual 3D simples (poste + cabeça de sinal + pedonal).

## 6. Sistema pedonal
- Reutiliza NPC existente (rotinas/filas/grupos/reações a veículos).
- Novo: espera perto de cruzamento quando sinal pedonal está em "wait".
- Não foi implementada máquina de estados completa de crossing em todos os casos (limitação).

## 7. Escolas e instituições (representação integrada)
- **Hospital do Prenda**: já existente; adicionados NPCs de saúde (`npc-health-1/2`) nas proximidades.
- **Polícia/serviço público (representação)**: NPCs patrulha (`npc-police-1/2`) na zona central.
- **Escola/vida escolar (representação)**: NPCs estudantes/professora (`npc-student-1/2`, `npc-teacher-1`) na zona escolar simulada perto do Largo/ruas pedonais; aparência com uniforme escolar simples (camisa clara/calça escura/mochila).
- Não foram adicionados novos edifícios institucionais complexos para evitar risco de sobreposição com lotes/edifícios mapeados.

## 8. Arquitetura / ficheiros
- Novo: `src/traffic/TrafficLightSystem.ts`, `src/traffic/TrafficSystem.ts`, `tests/traffic/TrafficLightSystem.test.ts`.
- Alterado: `src/core/Game.ts`, `src/vehicles/config/VehicleTypes.ts`, `src/vehicles/config/DefaultVehicles.ts`, `src/vehicles/config/VehicleConfig.ts`, `src/vehicles/rendering/VehicleModel.ts`, `src/vehicles/core/Vehicle.ts`, `src/vehicles/systems/VehicleManager.ts`, `src/npc/NPCController.ts`, `src/npc/NPCSpawnCatalog.ts`.
- Relatório: `docs/stage-5.7-living-urban-ecosystem.md`.

## 9. Testes e resultados
- `npx tsc --noEmit -p tsconfig.json`: PASS.
- `npx vitest run tests/traffic/TrafficLightSystem.test.ts tests/navigation/NavigationManager.test.ts`: PASS (2 files, 12 tests).
- `npm run build`: PASS.

## 10. Smoke/browser (não equivalente a QA visual completa)
- Vite dev em `:5175` respondeu 200.
- Reload + debug state: boot OK, `traffic.lights=6`, tráfego ativo (`private/wawa/bus` observados no estado), NPCs ativos.
- Screenshot smoke: `docs/screenshots/prenda/stage-5-7-qa/traffic-smoke.png` (capturado automaticamente; não inspeccionado visualmente pelo modelo).

## 11. Desempenho por qualidade (integração)
- Tráfego com budgets por qualidade (máx. veículos/spawn/update distance): LOW 6/4.5s/140m, MEDIUM 10/3s/190m, HIGH 16/2s/240m.
- Semáforos atualizados com custo baixo; tráfego não atualizado dentro de interiores.
- Não foi executado benchmark comparativo completo LOW/MEDIUM/HIGH nesta entrega (limitação de tempo/hardware).

## 12. Limitações / trabalho futuro
- Trânsito é uma base cinemática integrada (não uma simulação urbana completa com regras de prioridade complexas em todos os cruzamentos).
- Semáforos cobrem subconjunto de interseções (6) para custo/controlabilidade.
- Sem linhas de retenção desenhadas dedicadas e sem IA avançada de cedência em cruzamentos não sinalizados.
- NPC crossing é regra simples de espera perto de interseção; não cobre todos os estados pedidos (ex.: concluir travessia iniciada com mudança de fase em todos os cenários).
- Táxis/wawas/autocarros/camiões têm rota/paragem/movimento básicos; não há embarque/desembarque funcional completo do jogador nem sistema de bilhética/rotas nomeadas UI.
- Motos configuradas mas visual ainda simplificado (usa base com add-on, não modelo de moto dedicado).
- Não foram criados novos edifícios de escola/esquadra/banco para evitar risco de conflito com mapeamento existente; representação feita por NPCs/zonas/POIs existentes.
- Não foi feita inspeção visual humana das capturas nem benchmark no i5-1135G7/Iris Xe.
- Nenhum commit/push feito.
