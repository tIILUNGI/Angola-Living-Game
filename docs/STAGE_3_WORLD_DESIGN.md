# Stage 3 — World Design: Bairro Nova Esperança

> Documento de planeamento espacial escrito **antes** da construção da geometria e **sincronizado no final do Stage 3** com o layout, valores e helpers efetivamente implementados (ver §9–§11).
> Fonte de verdade dos dados: `src/data/world/bairro-nova-esperanca.ts`.
> Este documento e os testes `tests/world/WorldLayout.test.ts` verificam que o plano é cumprido.

> **Revisões face ao plano inicial (todas refletidas abaixo):** a Oficina Kubanza foi deslocada para `(47,5; 42,4)` com fachada **norte** (libertando o quintal a sul); o 3.º contentor (`container-rust`) passou para `(34,5; 48,5)`; a contagem final de árvores/arbustos é 37/19; a 2.ª banca do mercado ficou em `(1,5; 47,6)`; os valores finais de oclusão da câmara, iluminação, presets gráficos e desempenho estão nas secções 6.2, 7 e 9–11.

## 1. Sistema de coordenadas

- **1 unidade Three.js = 1 metro.**
- **+X = Este, −X = Oeste, +Z = Sul, −Z = Norte, +Y = cima.**
- Área total: **120 × 120 m** → X ∈ [−60, +60], Z ∈ [−60, +60] (14 400 m²).
- A câmara em `yaw = 0` olha para **Norte (−Z)**; o jogador nasce em `(−24, 12)` voltado para Norte.
- Modelos (edifícios, bancas, quiosque) são construídos em coordenadas locais com **+Z = fachada principal**; `facingToYaw()` roda-os para a rua que defrontam.
- Passeios e praça têm cota **+0,14 m**; as ruas ficam a **0,00 m**. O jogador sobe/desce automaticamente o lancil.

## 2. Plano urbanístico

O bairro é uma zona mista fictícia inspirada em Luanda: habitação a norte e em quintais murados, comércio de proximidade a sul, via principal a oeste e um largo público no centro.

```text
                            NORTE  (−Z)
        ┌──────────────────────┬──────────────────────┬──────────────────────┐
        │  Noroeste            │  Norte-central       │  Nordeste            │
        │  Casa da Dona Luzia  │  Casa dos Muceques   │  Residencial Kaxito  │
        │  Mercearia Kiaxi     │  Ed. Nova Esperança  │  Casa Esperança      │
        │  (quintal + árvores) │  (quintal murado)    │  (quintal murado)    │
        ├──────────── Rua da Esperança (8 m) ───────────────────────────────┤
        │  Oeste               │  CENTRO              │  Este                │
        │  Padaria Muxima      │  LARGO DA ESPERANÇA  │  Salão Nzinga        │
        │  Farmácia Kissama    │  fonte, árvores,     │  (quintal + árvores) │
        │                      │  bancos, quiosque    │                      │
        ├──────────── Rua do Comércio (8 m) ────────────────────────────────┤
        │  Sudoeste            │  Sul-central         │  Sudeste             │
        │  Café Semba          │  Mercado informal    │  Oficina Kubanza     │
        │  (quintal + árvores) │  (3 bancas + árvores)│  (quintal + árvores) │
        └──────────────────────┴──────────────────────┴──────────────────────┘
                            SUL  (+Z)
   OESTE (−X) ◄── Avenida Principal (12 m, N–S, x = −24) ──►  Rua dos Muceques (8 m, N–S, x = +22)
```

### 2.1 Vias e passeios

| Via | Eixo | Centro | Largura asfalto | Passeios | Extensão |
|---|---|---|---|---|---|
| **Avenida Principal** | N–S | x = −24 | **12 m** (x −30…−18) | **2,5 m** cada lado (x −32,5…−30 e −18…−15,5) | z −60…+60 |
| **Rua dos Muceques** | N–S | x = +22 | **8 m** (x 18…26) | 2,2 m cada lado (x 15,8…18 e 26…28,2) | z −60…+60 |
| **Rua da Esperança** | E–W | z = −8 | **8 m** (z −12…−4) | 2,2 m cada lado (z −14,2…−12 e −4…−1,8) | x −60…+60 |
| **Rua do Comércio** | E–W | z = +30 | **8 m** (z 26…34) | 2,2 m cada lado (z 23,8…26 e 34…36,2) | x −60…+60 |

- As vias N–S são contínuas; as vias E–W são cortadas nos cruzamentos com as vias N–S.
- Os passeios são gerados em troços entre corredores de cruzamento + **4 cunhais por cruzamento** (16 cunhais), sem sobreposições.
- Cada troço de passeio tem lancil de 0,18 m na aresta virada para o asfalto.
- **4 cruzamentos**: Avenida Principal × Rua da Esperança `(−24, −8)`, Avenida Principal × Rua do Comércio `(−24, 30)`, Rua dos Muceques × Rua da Esperança `(22, −8)`, Rua dos Muceques × Rua do Comércio `(22, 30)`.
- Marcações: eixo duplo amarelo e faixas de rodagem tracejadas na Avenida Principal; eixo tracejado nas ruas secundárias; linhas de bordo; passadeiras zebradas nos 4 cruzamentos; linhas de paragem.

### 2.2 Quarteirões e limites

Os quarteirões são as áreas interiores aos corredores de passeio:

| Quarteirão | X | Z | Conteúdo |
|---|---|---|---|
| Noroeste | −60…−32,5 | −60…−14,2 | Casa da Dona Luzia, quintal, Mercearia Kiaxi (fachada nascente), árvores |
| Norte-central | −15,5…15,8 | −60…−14,2 | Casa dos Muceques + quintal murado, Ed. Nova Esperança, árvores |
| Nordeste | 28,2…60 | −60…−14,2 | Residencial Kaxito, Casa Esperança + quintal murado, árvores |
| Oeste-central | −60…−32,5 | −1,8…23,8 | Padaria Muxima, Farmácia Kissama, árvores |
| Centro (praça) | −15,5…15,8 | −1,8…23,8 | Largo da Esperança, fonte, bancos, plantadores, quiosque |
| Este-central | 28,2…60 | −1,8…23,8 | Salão Nzinga, quintal, árvores |
| Sudoeste | −60…−32,5 | 36,2…60 | Café Semba, quintal, árvores |
| Sul-central | −15,5…15,8 | 36,2…60 | Mercado informal (3 bancas), árvores |
| Sudeste | 28,2…60 | 36,2…60 | Oficina Kubanza (fachada norte), quintal a sul com árvores e contentor `(34,5; 48,5)` |

O bloco Sudeste é o único onde o edifício está na metade norte do quarteirão: a Oficina Kubanza defronta a Rua do Comércio (z = 37,9, virada para norte) e o quintal com árvores e contentor fica a sul/sudeste (z 47…57).

**Limite do mundo:** mureta de betão + gradeamento metálico imediatamente fora de ±60 m. O jogador é limitado a ±(60 − raio 0,35) = **±59,65 m**; a câmara nunca sai do distrito.

## 3. Edifícios (coordenadas definitivas)

`footprint` = retângulo no mundo (AABB). `w × d` = largura da fachada × profundidade local. Todos os edifícios estão dentro do distrito e não se sobrepõem a ruas, passeios, lancis ou entre si (verificado por testes).

| # | ID | Nome | Tipo | Fachada | Centro (x, z) | w × d (m) | Pisos | Altura da parede (m) | Cobertura | Material base | Footprint (x / z) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `mercearia-kiaxi` | Edifício Kiaxi — **Mercearia Kiaxi** | Misto (E) | Este | (−38,0, −31,0) | 12 × 11 | 4 | 12,55 | Plana + caixa d'água | Reboco ocre | −43,5…−32,5 / −37,0…−25,0 |
| 2 | `casa-dona-luzia` | **Casa da Dona Luzia** | Casa térrea (A) | Sul | (−49,8, −22,5) | 12 × 10 | 1 | 3,45 (+1,80) | Telhado de quatro águas (telha) | Reboco creme | −55,8…−43,8 / −27,5…−17,5 |
| 3 | `casa-muceques` | **Casa dos Muceques** | Casa 2 pisos (B) | Sul | (−2,0, −27,0) | 12 × 10 | 2 | 6,35 (+1,55) | Telhado de duas águas (telha) | Reboco rosa | −8,0…4,0 / −32,0…−22,0 |
| 4 | `residencial-nova-esperanca` | **Edifício Nova Esperança** | Apartamentos (C) | Este | (9,9, −43,0) | 15 × 11 | 5 | 15,35 | Plana + caixa d'água | Reboco terracota | 4,4…15,4 / −50,5…−35,5 |
| 5 | `residencial-kaxito` | **Residencial Kaxito** | Apartamentos (C) | Oeste | (33,9, −47,0) | 14 × 11 | 3 | 9,50 | Plana + caixa d'água | Reboco areia | 28,4…39,4 / −54,0…−40,0 |
| 6 | `casa-esperanca` | **Casa Esperança** | Casa térrea (A) | Oeste | (36,3, −27,5) | 10 × 9,6 | 1 | 3,50 (+1,35) | Telhado de duas águas (zinco) | Reboco verde | 31,5…41,1 / −32,5…−22,5 |
| 7 | `padaria-muxima` | Edifício Muxima — **Padaria Muxima** | Misto (E) | Este | (−38,0, 8,0) | 12 × 11 | 3 | 9,65 | Plana + caixa d'água | Reboco azul | −43,5…−32,5 / 2,0…14,0 |
| 8 | `farmacia-kissama` | **Farmácia Kissama** | Loja (D) | Sul | (−49,0, 19,15) | 11 × 8,5 | 1 | 4,05 | Plana + caixa d'água | Reboco branco | −54,5…−43,5 / 14,9…23,4 |
| 9 | `salao-nzinga` | **Salão Nzinga** | Loja (D) | Oeste | (32,6, 5,0) | 10 × 8 | 1 | 4,05 | Plana | Reboco rosa | 28,6…36,6 / 0,0…10,0 |
| 10 | `oficina-kubanza` | **Oficina Kubanza** | Loja/oficina (D) | **Norte** | (47,5, 42,4) | 12 × 9 | 1 | 4,25 | Plana (telhado de zinco) + caixa d'água | Betão claro | 41,5…53,5 / 37,9…46,9 |
| 11 | `cafe-semba` | Edifício Semba — **Café Semba** | Misto (E) | Este | (−37,5, 48,0) | 11 × 10 | 3 | 9,35 | Plana + caixa d'água | Reboco amarelo | −42,5…−32,5 / 42,5…53,5 |

Todos os edifícios têm: fundação/embasamento em betão, paredes com textura de reboco, molduras/cornijas, **janelas com profundidade real** (caixilharia, vidro, peitoril saliente, grade ou contraventos conforme o estilo), porta de entrada, cobertura e caixas d'água/estruturas de cobertura quando aplicável. Os 6 edifícios comerciais/mistos têm montra, porta, letreiro legível e toldo.

### 3.1 Identidade angolana (decisões)

- Cores e acabamentos diversos: ocres, terracotas, rosas desbotados, azuis, verdes e amarelos; betão à vista na oficina.
- **Muros de proteção com pilares, capeamento e portões metálicos fechados** em 3 quintais (Casa da Dona Luzia, Casa dos Muceques, Casa Esperança).
- **Caixas d'água** e casas de máquinas nas coberturas planas; telhas cerâmicas e chapas de zinco nas casas.
- **Varandas** com laje e gradeamento metálico nos edifícios de apartamentos e mistos; grades de segurança em janelas térreas.
- **Toldos** de lona nos estabelecimentos; letreiros fictícios em português (sem marcas reais): *Mercearia Kiaxi, Padaria Muxima, Farmácia Kissama, Salão Nzinga, Oficina Kubanza, Café Semba, Quiosque da Praça, Banca da Dona Marta, Legumes da Terra, Banca do Sr. António*.
- **Mercado informal** com bancas de madeira, toldos coloridos e produtos; **quiosque** no largo; palmeiras e árvores de fruta em quintais.
- **Rede elétrica aérea** sobre postes de betão na Rua dos Muceques, com cabos em catenária.

## 4. Espaço público central — Largo da Esperança

- Retângulo: x ∈ [−15,5; 15,8], z ∈ [−1,8; 23,8]; pavimento decorativo em calçada/checker a +0,14 m.
- **Fonte** circular no centro `(0; 10,5)`, raio 2,45 m, com bacia em betão, água animada por shader simples, 4 cortinas de água finas, medalhão de calçada e pinha central. Colisor circular r = 2,75 m (raio 2,45 + 0,3).
- **4 bancos** de madeira virados para a fonte: `(−4,9; 10,5)`, `(4,9; 10,5)`, `(0; 5,6)`, `(0; 15,4)`.
- **3 plantadores** com arbustos: `(−6,6; 3,0)`, `(6,2; 3,0)`, `(−6,4; 15,6)`.
- **7 árvores** (5 de copa + 2 palmeiras): `(−11; 4,2)`, `(10,8; 4,2)`, `(−11; 20,3)`, `(−5,2; 21,2)`, `(6; 21,3)`, `(−13,2; 14,8)`, `(13,6; 9,2)`.
- **4 lanternas** baixas de praça + 6 pilaretes nos acessos.
- **Quiosque da Praça** `(11,2; 17,8)`, 3,2 × 2,4 m, virado a Oeste, com balcão, cobertura metálica e letreiro.

## 5. Elementos ambientais

| Elemento | Quantidade / localização |
|---|---|
| Candeeiros de rua | **30** no total: 26 candeeiros de rua ao longo das 4 vias (braço virado para a estrada) + 4 lanternas baixas de praça |
| Postes de eletricidade + cabos | 7 postes em x = 27,25 (lado este da Rua dos Muceques), 6 vãos com 3 cabos em catenária cada |
| Árvores | **37** (copas de rua, árvores de fruta e 2 palmeiras), troncos com colisor |
| Arbustos | **19** em quintais + plantadores da praça (decorativos, sem colisor) |
| Bancos | 4 na praça |
| Plantadores | 3 na praça |
| Contentores | 3: quintal noroeste `(−46,5; −38,8)` verde, mercado `(12,8; 52,0)` azul, sudeste `(34,5; 48,5)` enferrujado (rotação π/2) |
| Bancas de mercado | 3 no quarteirão sul-central: `(−7; 45,5)`, `(1,5; 47,6)`, `(9,2; 45,2)` |
| Quiosque | 1 na praça |
| Pilaretes | 6 nos acessos à praça |
| Tampas de esgoto | 8 nas ruas |
| Sarjetas | Grelhas junto aos lancis nos cruzamentos e ao longo da Avenida Principal (decorativas) |
| Muros/portões | 3 quintais murados com portão metálico fechado + mureta/grade perimetral |

Colisores (total real **123** = 11 edifícios + 75 props + 37 troncos; 42 caixas AABB + 81 círculos): edifícios (11 caixas), muros/portões dos 3 quintais, quiosque, bancas (3), fonte (círculo), bancos (4), plantadores (3), contentores (3), troncos (37), postes (7), candeeiros (30), pilaretes (6). Objetos puramente decorativos (capeamentos, grades, janelas, toldos, sarjetas, tampas, cabos, arbustos) **não** têm colisores próprios.

**Ocultadores da câmara (19):** 11 caixas das paredes estruturais dos edifícios + quiosque + 3 contentores + 3 bancas + fonte (8 props grandes).

## 6. Estratégia de colisões

### 6.1 Jogador
- `StaticCollisionWorld` implementa a interface existente `PhysicsWorld` (`resolve(position, radius)`), sem alterar o contrato nem instalar Rapier.
- **Limites:** clamp a ±(60 − raio).
- **Colisores:** caixas AABB (edifícios, muros, quiosque, bancas, bancos, plantadores, contentores) e círculos (troncos, postes, candeeiros, pilaretes, fonte). Resolução iterativa (3 passagens) círculo-vs-AABB / círculo-vs-círculo, com deslize ao longo de paredes; se o centro ficar dentro de uma caixa, é empurrado pela face de menor penetração.
- **Cotas de solo:** `groundHeightAt(x, z)` devolve 0,14 m em passeios/cunhais/praça/bancas e 0 nas ruas (41 regiões de solo; `pointInRect` inclusivo nas bordas; devolve a região mais alta). `PlayerMovement` usa `CollisionResult.groundHeight` para subir degraus baixos quando apoiado no chão e descer suavemente (≤ 0,3 m) ao sair do passeio; expõe `groundHeight` e `PlayerController` passa-o ao modelo visual; a gravidade e o salto mantêm-se exatamente como no Stage 2.
- `PlayerMovement` continua a ler apenas `PhysicsWorld`; `FlatGroundWorld` mantém-se para testes e como solver plano de reserva.

### 6.2 Câmara
- `resolveCameraOcclusion` lança um raio do alvo (altura 1,5 m acima dos pés do jogador) até à posição desejada da câmara e testa-o contra os 19 AABBs 3D insuflados (**padding 0,28 m, margem 0,12 m**): 11 edifícios + quiosque + 3 contentores + 3 bancas + fonte.
- **Caixas dos edifícios = apenas paredes estruturais** (`makeCameraBox(footprint, height)`), sem o avanço de varandas/beirais/alpendres. Isto garante que o alvo (jogador encostado à fachada) fica sempre ≥ 0,07 m fora da caixa insuflada e a câmara não colapsa.
- Se houver interseção, a câmara é puxada ao longo do raio alvo→câmara para o ponto seguro imediatamente antes do obstáculo (`segmentAabbEntryRatio`; origem dentro da caixa → fator 0 → câmara no alvo, nunca além da parede). Não há distância mínima artificial de 0,8 m nem desvio lateral.
- O solo é respeitado pelo limite y ≥ 0,3 m já existente. Sem obstáculos no raio, o comportamento do Stage 2 mantém-se inalterado.
- **Limitação conhecida:** com o jogador encostado a uma parede e a câmara rodada para o lado da parede, a câmara fica muito perto do alvo (ver `KNOWN_ISSUES.md`).

## 7. Estratégia de desempenho

- **Geometria fundida por material** (`StaticMeshBuilder` + `mergeGeometries`): cada edifício passa a ~6–10 meshes (um por material) em vez de centenas de peças; ruas, passeios, mobiliário e vegetação são igualmente fundidos por material.
- **Materiais partilhados** (`MaterialLibrary`): **65 materiais de paleta** (63 usados em malhas + 2 de reserva) + **10 letreiros**; **21 padrões procedurais** em `DataTexture` 128²/256² (sRGB, repeat, mipmaps) e letreiros em `CanvasTexture` 512×112 (fallback 4×4 em Node); sem downloads.
- **Sombras seletivas e estáticas:** mapa de sombras pré-calculado uma vez (`shadowMap.autoUpdate = false`, `needsUpdate = true` no arranque, na troca de qualidade/preset ou via `requestShadowRefresh()`); apenas edifícios, mobiliário e árvores projetam sombra; o jogador usa sombra de contacto. Desligadas em Low. Extensão do mapa: 74 m de meio-lado.
- **Frustum culling** ativo (Three.js) com bounding spheres calculadas por mesh; o chão e as ruas são grandes e sempre visíveis.
- **Instancing:** não é necessário para os volumes atuais porque a fusão por material já reduz as chamadas de desenho; `InstancedMesh` fica reservado para vegetação/veículos em maior escala.
- **Qualidade ajustável em runtime** (`1` = Baixa, `2` = Média [omissão], `3` = Alta, ou `?quality=low|medium|high`). Sem reconstruir o projeto.
- **Sem pós-processamento, sem shadow maps em Low, sem assets externos, sem dependências novas.**
- **Dispose completo:** geometrias fundidas, texturas, materiais, luzes, renderer, listeners e nuvens de linhas (teste de dispose único por geometria).

Metas: ≥ 30 FPS em Low na Intel Iris Xe (objetivo), 60 FPS em Medium se o hardware permitir; **resultado real: 60 FPS (limitado por vsync) nos três presets, incluindo a vista aérea** — ver `TESTING.md`.

## 8. Referências visuais e decisões arquitetónicas

- Referência conceptual: bairros periurbanos e centrais de Luanda — mistura de casas de alvenaria com telha, prédios de apartamentos com varandas e caixas d'água, lojas ao rés-do-chão com toldos, muros altos com portões metálicos, mercados de rua com toldos de lona, postes de eletricidade com cabos aéreos, palmeiras e árvores de fruta.
- Sem fotos, modelos ou texturas externas: tudo é geometria e textura procedural original, evitando questões de licença e consumo de disco.
- Céu de dia seco e luminoso: gradiente azul-poeira no zénite para creme quente no horizonte, sol alto a sudeste, luz hemisférica suave, sombras com preenchimento ambiente (sem pretos absolutos), fog quente longínquo.
- Não foram implementados: NPCs, veículos, trânsito, interiores, portas funcionais, ciclo dia/noite, economia, missões.

## 9. Iluminação, atmosfera e presets gráficos (valores finais)

### 9.1 Iluminação (`LightingSystem`, `DEFAULT_LIGHTING_CONFIGURATION`)
- **Céu:** domo procedural de raio **300 m** centrado na câmara (`LightingSystem.update(cameraPosition)`), shader de gradiente **zénite `0x2c7cd0` → horizonte `0xe4dac6` → solo `0xb8a17c`** com halo solar; `fog` não afeta o domo.
- **Sol:** `DirectionalLight` branco-quente, intensidade **2,55**, **azimute 0,86 rad**, **elevação 0,9 rad**, sombra ortográfica com **74 m de meio-lado**, `shadow.bias`/`normalBias` controlados; posição segue o alvo da sombra.
- **Luz de preenchimento:** `AmbientLight` intensidade **0,34** + `HemisphereLight` (céu/solo) intensidade **0,98** — evita pretos absolutos.
- **Fog:** `Fog(0xe0d4bf, 78, 265)`; câmara `far 560`; `fog.visible = preset.fog` (true em todos os presets atuais).
- Sem PMREM, sem pós-processamento, sem ciclo dia/noite. Todos os parâmetros ficam em `LightingConfiguration` para futuros ajustes de hora do dia.
- `applyQuality(preset)`: liga/desliga sombras, escolhe `shadowMap.type` (`BasicShadowMap` / `PCFShadowMap` / `PCFSoftShadowMap`) e `shadowMapSize` (512/1024/2048), e pede refresh único das sombras.

### 9.2 Presets (`QUALITY_PRESETS`, `WorldConfiguration.ts`)

| Preset | Tecla | Rácio de píxeis | `pixelRatio` efetivo | Sombras | Mapa | Tipo | Anisotropia | `foliageDetail` | Fog |
|---|---|---|---|---|---|---|---|---|---|
| `low` — Baixa | `1` | 1,0 | `min(DPR, 1)` | não | 512 | basic | 1 | 0,6 | sim |
| `medium` — Média (omissão) | `2` | 1,25 | `min(DPR, 1,25)` | sim | 1024 | pcf | 2 | 0,85 | sim |
| `high` — Alta | `3` | 2,0 | `min(DPR, 2)` | sim | 2048 | soft | 4 | 1,0 | sim |

- `?quality=low|medium|high` (parser tolerante a maiúsculas/espaços; valor inválido → `medium`).
- `Digit1/2/3` em `Game` → `setQuality`; a dica de controlos mostra `1 2 3 Gráficos: Baixa|Média|Alta`.
- `foliageDetail` está definido e testado mas **ainda não é consumido** pela vegetação (ver `KNOWN_ISSUES.md`).

## 10. Estatísticas reais do distrito construído

| Métrica | Valor |
|---|---|
| Dimensão / nome | 120 × 120 m — Bairro Nova Esperança |
| Edifícios / vias | 11 / 4 |
| Árvores / arbustos | 37 / 19 |
| Bancas de mercado / candeeiros / contentores | 3 / 30 / 3 |
| Colisores | 123 (42 AABB + 81 círculos): 11 edifícios + 75 props + 37 troncos |
| Ocultadores de câmara | 19 |
| Regiões de solo | 41 |
| Malhas do distrito (estimativa de draw calls) | 225 malhas + 1 objeto de linhas = 226 |
| Triângulos | 205 068 |
| Materiais / texturas | 73 (65 de paleta [63 em uso] + 10 letreiros → 73 materiais registados) / 31 (21 padrões + 10 letreiros) |
| Tempo de construção | ~350–510 ms (varia por execução) |
| `renderer.info` no spawn (Médio) | 136 chamadas, 181 812 triângulos, 239 geometrias, 32 texturas (31 + sombra) |
| `renderer.info` vista aérea (Médio) | 244 chamadas, 208 358 triângulos, 239 geometrias, 32 texturas |

> Nota: os 73 materiais em `WorldBuildStats.materialCount` = 63 materiais de paleta efetivamente usados (65 definidos em `MaterialKeys.ts`, 2 de reserva) + 10 letreiros. As 31 texturas da biblioteca = 21 padrões + 10 letreiros; `renderer.info.memory.textures` é 31 em Baixa (sem sombras) e 32 em Média/Alta (31 + mapa de sombras).

## 11. Helpers e testes de suporte

### 11.1 Ajudas de desenvolvimento (apenas `import.meta.env.DEV`)
`window.__ANGOLA_DEBUG__` = `{ getState, setQuality, teleport, setCameraLook, inspectCamera, clearInspectCamera }`:
- `getState()` → `{ version, quality, player, camera: { yaw, pitch, position, occluded }, fps, world: WorldBuildStats, render: { calls, triangles, geometries, textures } }`.
- `setQuality('low' | 'medium' | 'high')`; `teleport(x, z, facingYaw?)` (usa `Game.teleportPlayer`); `setCameraLook(yaw, pitch?)`; `inspectCamera(position, target)` / `clearInspectCamera()` (câmara de inspeção para capturas; não altera o jogador). O build de produção não expõe o handle.

### 11.2 Testes que verificam este plano
- `tests/world/WorldLayout.test.ts` (18): vias, cruzamentos, edifícios dentro do distrito e sem sobreposições, quarteirões, limites, spawn livre, IDs/letreiros, coerência com este documento.
- `tests/world/RoadSystem.test.ts` (6), `BuildingSystem.test.ts` (9), `WorldBuilder.test.ts` (8), `MaterialLibrary.test.ts` (6), `DistrictNavigation.test.ts` (15), `QualityAndLighting.test.ts` (8).
- `tests/physics/StaticCollisionWorld.test.ts` (18), `CameraCollision.test.ts` (14), `tests/core/GameConfiguration.test.ts` (6).
- Total do projeto: **15 ficheiros, 149 testes** (ver `TESTING.md`).
