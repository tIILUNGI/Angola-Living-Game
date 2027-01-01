# STAGE 5.3 — Advanced Vehicle Physics, Driving Dynamics & Collision System

## Resumo
Implementação da Fase 5.3 sobre o sedan/vehicle stack existente (Three.js + TypeScript + Vite, física própria). O sedan mantém-se o veículo principal jogável (`car-1`) e foram adicionados 2 veículos de catálogo (`car-2` SUV, `car-3` desportivo) para validar o sistema por configuração. Não houve commit/push.

## Ficheiros alterados/criados
- Física/colisão: `src/vehicles/physics/VehiclePhysics.ts` (reescrito), `src/vehicles/physics/VehicleCollision.ts` (novo).
- Danos: `src/vehicles/damage/VehicleDamage.ts` (novo).
- Superfícies: `src/vehicles/surfaces/VehicleSurface.ts` (novo).
- Configuração: `src/vehicles/config/VehicleTypes.ts`, `src/vehicles/config/DefaultVehicles.ts`, `src/vehicles/config/VehicleConfig.ts` (novo).
- Core/render/sistemas: `src/vehicles/core/Vehicle.ts`, `src/vehicles/rendering/VehicleModel.ts`, `src/vehicles/systems/VehicleManager.ts`, `src/vehicles/systems/VehicleHud.ts`, `src/vehicles/systems/VehicleAudio.ts` (novo).
- Mundo/colisão estática: `src/physics/StaticCollisionWorld.ts` (surfaceMap), `src/world/WorldBuilder.ts` (buildSurfaceMap).
- NPCs: `src/npc/NPCVehicleReaction.ts` (novo), `src/npc/NPCController.ts`, `src/npc/NPCManager.ts`, `src/npc/NPCAnimation.ts`.
- Jogo/debug/UI: `src/core/Game.ts`, `src/main.ts`.
- Testes: `tests/vehicles/VehicleDynamics.test.ts` (novo), `tests/vehicles/VehicleCollisionDamageSurface.test.ts` (novo), `tests/npc/NPCVehicleReaction.test.ts` (novo); testes existentes de veículos mantidos.

## Fase B — Física do veículo
- Modelo longitudinal/lateral próprio (não arcade simples): velocidade world `(vx,vz)`, `yaw`, `yawRate`, `steerAngle`.
- Aceleração progressiva por curva de potência (`powerKw`) + cap por aceleração base, com limitador perto da velocidade máxima e resistência aerodinâmica (`dragCoefficient`, `frontalArea`) + resistência de rolamento por superfície.
- Travagem progressiva por `brakeDecel` e handbrake independente (`handbrakeDecel`), com desaceleração por resistência quando solta o acelerador.
- Marcha-atrás com limite próprio (`reverseMaxKmh`) e inversão de rotação/viragem.
- Massa/aderência: transferência de peso longitudinal sobre eixos, forças laterais por slip angle com saturação por atrito (`maxLateralGrip`, `frontGrip`, `rearGrip`, grip da superfície).
- Direcção dependente da velocidade (`steeringSpeedFalloff`) e auto-centragem (`steeringReturnRate`).
- Substeps até 1/120 s (máx. 8) para estabilidade com dt variável.
- Estado exposto: `speed, vx, vz, yawRate, lateralSpeed, rpm, slip, surface`.

## Fase C — Steering/drift/handbrake
- `Space` (binding `jump`) = handbrake por hold (`isActionPressed`); não é toggle permanente.
- Handbrake reduz aderência traseira (`driftGrip`), aplica desaceleração traseira e assist de yaw controlado (limitado por `MAX_YAW_RATE`).
- Steering progressivo e reduzido a alta velocidade; recuperação ao soltar volante/handbrake.
- Drift controlado (não rotação arcade instantânea): lateral slip/yaw aumentam com handbrake e voltam a valores estáveis após libertar.
- Testes cobrem: steer progressivo, limite lateral, handbrake produz drift e recupera, contravolante reduz yaw.

## Fase D — Colisões
- `VehicleCollision.ts`: OBB do veículo vs AABB do mundo (`StaticCollisionWorld.getBoxes/getCircles`) com SAT no plano XZ; ignora caixas `vehicle-*` (proxies AABB para peões/player), ignora obstáculos elevados/ground patches irrelevantes.
- OBB vs OBB para veículo-veículo (`VehicleManager` passa obstáculos dos outros carros).
- Resolução por penetração + impulso normal com restituição baixa, atrito tangencial, resposta angular (yaw) por offset do ponto de contacto.
- `VehicleImpact` registado (speed closing, normal, zona, colliderId/type, ponto). Zonas: front/rear/left/right/angled.
- World bounds tratados como colisão.
- Sem atravessar muros/edifícios/veículos (verificado por testes e QA funcional de bounds/wall).

## Fase E — Danos/deformação
- `VehicleDamage.ts`: HP/strength por veículo (`structuralStrength`), threshold (`damageThreshold`), perfil front/rear/side.
- Estados: `pristine`, `minorDamage`, `moderateDamage`, `severeDamage`, `disabled`.
- Dano aplicado por impacto real (closing speed) com multiplicador de massa e zona; acumula por zona.
- Deformação visual moderada no `VehicleModel`: grupos por zona (`damage-front/rear/left/right`) com deslocamento/escala/rotação proporcional; faróis/lanternas escurecem/quebram, vidros escurecem/ficam mais ásperos, pintura perde clearcoat/escurece.
- Materiais de vidro clonados por zona (`glassFrontMat/glassRearMat/glassSideMat`) para não “partir” tudo globalmente.
- Condição mecânica derivada dos danos: `power`, `grip`, `brakes`, `steeringPull`, `steeringWobble`, `engineDisabled`.
- `disabled`: motor desligado/sem aceleração, estado `disabled`, imobilização prática (brake/handbrake forçados). Pode sair do carro quando parado.
- `repair()` restaura dano e geometria (`resetDamage()`); Game expõe `repairVehicles()` e preserva estado `driving` se o jogador estiver dentro.
- Tuning aplicado: escala de dano reduzida para ~moderado em embate médio e severo/disabled em embate muito forte.

## Fase F — NPC awareness/reaction
- `NPCVehicleReaction.ts`: avaliação de ameaça (`assessVehicleThreat`) por corredor frontal, tempo até impacto, distância lateral, velocidade e proximidade imediata.
- `NPCManager.update` recebe `vehicleThreats` do `VehicleManager.getThreats()` e avalia NPCs activos.
- Reacção integrada no `NPCController` sem máquina paralela: estados `startle -> dodge -> recover -> idle`.
- Interrupção limpa de fila/actividade/assento/social/group (`release` com vacate no manager); parceiro social é limpo.
- Dodge move o NPC para fora da trajectória (com colisão do mundo, inversão se bloqueado); recover curto; cooldown evita spam.
- NPCs próximos de quem desvia recebem startle (reacção social simples).
- Animação (`NPCAnimation.ts`): poses `startle`, `dodge`, `recover`.
- Sem gore/lesões gráficas; NPC não desaparece.

## Fase G — Superfícies
- `VehicleSurface.ts`: `asphalt`, `dirt`, `sand`, `grass`, `sidewalk`, `wetRoad` (overlay sobre asfalto) com perfis de grip/rolling/braking/drag/steering/drift.
- `buildSurfaceMap` usa a geografia real do Prenda (`data.roads` via `computeRoadLayout` oriented/rect, `groundPatches` urbanos, `plazaBounds`).
- `StaticCollisionWorld.surfaceMap` + `WorldBuilder` ligam o mapa ao mundo.
- Física consome superfície por posição (`world.surfaceMap.sample(x,z)`), afectando aceleração/tracção/derrapagem/travagem.
- Wet road: overlay automático à noite (21:00–06:00) por defeito, override por debug (`setWetRoads`).

## Fase H — Câmara/feedback
- `VehicleAudio.ts` (WebAudio procedural): motor (oscillators + filtro) por RPM/velocidade/throttle, hiss/ruído de derrapagem por slip, travagem por brake+speed, impacto one-shot por intensidade; ligado ao bus SFX existente.
- Câmara third-person: shake por impacto (trauma decai), pitch por aceleração/travagem, FOV aumenta ligeiramente com velocidade e regressa à base; oclusão de câmara existente preservada.
- Cockpit mantém comportamento anterior; FOV restaurado ao sair.

## Fase I — Configuração por veículo
- `DefaultVehicles.ts`: `COMPACT_SEDAN` (172 km/h, 1380 kg, 110 kW), `URBAN_SUV` (165 km/h, 1920 kg, 140 kW), `STREET_SPORTS` (235 km/h, 1260 kg, 230 kW), com perfis de handling/dano distintos.
- `resolveVehicleConfig` aplica defaults por categoria para configs legacy.
- `VehicleManager.spawnFleet()` spawna SUV/desportivo em ruas reais (Rua dos Sertanejos / Rua Eng. Francisco Sales de Lemos).

## Fase J — Validação executada
- `npx tsc --noEmit -p tsconfig.json`: PASS.
- `npm run build`: PASS (Vite build ok; warning de chunk grande já existente).
- `npx vitest run tests/vehicles tests/npc/NPCVehicleReaction.test.ts`: PASS (5 ficheiros, 33 testes).
- Testes novos cobrem: catálogo/config, aceleração progressiva, top speed por classe, travagem, marcha-atrás, estabilidade/substeps, steering speed-sensitive, drift/handbrake/recuperação, countersteer, colisão OBB world/vehicle, danos/condição/repair, superfícies e `assessVehicleThreat`.

## Browser QA (funcional, ambiente com limitações)
- Dev server: `http://127.0.0.1:5175/` (Vite). Debug hooks usados: `__ANGOLA_DEBUG__`.
- Boot OK após fix de collider inválido (vehicle collider inicializado com bounds válidos antes de `addBox`).
- Estado real verificado: 3 veículos spawnados em asfalto (`car-1/-30,41.6`, `car-2/-66,41.6`, `car-3/-42.2,78`), todos `pristine`.
- Entrada em veículo (`enterVehicle`) OK; condução activa confirmada (`driving=true`).
- Colisão frontal contra world bounds: impacto registado (`colliderType=bounds`, `zone=front`), dano aplicado, crush frontal, veículo imobilizado em dano extremo; sem atravessar bounds.
- Handbrake/drift (estado lido): com Space+A a ~68 km/h houve `yawRate` ~0.65, `lateralSpeed` negativo, `slip` > 0 e yaw alterado; após soltar, slip reduziu (recuperação controlada).
- NPC reaction: lógica validada por testes unitários e integração por ameaça (`getThreats` -> `NPCManager.update` -> `reactToVehicle`); QA visual interactiva ficou limitada por throttling/timing do browser neste ambiente (não fiável para medir deslocação em tempo real), por isso não reivindico aprovação visual completa.
- Screenshots capturadas para inspeção manual: `docs/screenshots/prenda/stage-5-3-qa/01-driving-straight.png`, `02-collision-damaged.png`, `03-drift-handbrake.png`. **Não inspeccionei as imagens visualmente neste ambiente (modelo sem visão).**

## Problemas encontrados / limitações
- Não foi possível inspeccionar screenshots visualmente (limitação do ambiente/modelo). As capturas existem para revisão do utilizador.
- O browser QA em tempo real sofreu throttling/inconsistência de frame pacing no ambiente de automação; números de aceleração foram validados por testes determinísticos.
- Tuning de dano foi ajustado (escala base 0.34) para evitar incapacidade total em embate médio; pode precisar de afinação fina com feeling de jogo.
- Sem som verificado por ouvido no ambiente automatizado (áudio WebAudio ligado por código).
- Validação visual final de NPC dodge/recover em cena e qualidade exacta de deformação 3D continua recomendada em sessão interactiva.

## Afinação recomendada (seguinte)
- Calibrar `structuralStrength/damageThreshold` por carro após playtest.
- Afinar `steeringSpeedFalloff`, `driftGrip` e `handbrakeYawAssist` por feeling.
- Adicionar partículas/fumo simples para dano severo e skid marks opcionais (baixo custo).
- Validar posições de spawn em playtest completo e evitar qualquer overlap futuro com props dinâmicos.
- Considerar desacoplamento entre `repair()` e estado `driving` numa API explícita (`repairAndRestore`/estado).
