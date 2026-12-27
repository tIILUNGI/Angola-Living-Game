# PRENDA — World Design (PRELIMINAR, Fase C)

> **Estado:** documento de planeamento geográfico/técnico. **NÃO aprovado. NÃO implementado.**
> **Regra:** nenhuma geometria do Prenda deve ser construída antes de aprovação explícita do responsável.
> **Princípio:** autenticidade geográfica > velocidade. O que não estiver confirmado fica registado como pendente.

## 1. Identidade

| Campo | Valor |
|---|---|
| Nome no jogo | **PRENDA** |
| Localização | Prenda, Luanda, Angola |
| Distrito urbano (referência administrativa) | Maianga (confirmar enquadramento administrativo atual) |
| Centro de referência (fornecido pelo utilizador) | Latitude **−8.837545**, Longitude **13.211497** |
| Referência de mapa | https://www.google.com/maps?q=Prenda,+Luanda,+Angola |
| Referência cartográfica (utilizador) | https://www.google.com/maps/@-8.8375455,13.2114979,15z |

**Nota de honestidade:** esta revisão usou referências públicas textuais/cartográficas acessíveis por pesquisa (OpenStreetMap/OpenAlfa/Mapcarta/Wikimapia e fontes documentais/noticiosas surfaced). **Não foi possível fazer inspeção visual interativa completa no Google Maps/satélite dentro desta sessão.** As posições exatas de lotes, limites de quarteirões, traçados finos de ruas e fachadas **não** estão confirmadas.

## 2. Área geográfica e dimensão proposta

### 2.1 Situação atual (a substituir)
- Área jogável atual: **120 × 120 m** (14 400 m²), quadrado centrado em (0,0), limites X/Z ∈ [−60, +60].
- Identidade atual: bairro fictício “Bairro Nova Esperança” (a retirar).

### 2.2 Avaliação
120 × 120 m é **insuficiente** para representar o Prenda com lotes, vias reais e pontos de referência reconhecíveis. O recorte real em torno do centro de referência (zoom 15) abrange vários quarteirões, a malha viária principal e múltiplos lotes; comprimir tudo em 120 m tornaria o bairro irreconhecível e misturaria referências distantes.

### 2.3 Proposta de dimensão (pendente de validação no mapa)
| Opção | Dimensão | Área | Uso recomendado |
|---|---:|---:|---|
| A (mínima) | 240 × 240 m | 57 600 m² | Recorte pequeno: poucos lotes + 1–2 referências. Risco: ainda pouco reconhecível. |
| **B (recomendada)** | **320 × 320 m** | **102 400 m²** | Recorte jogável inicial com margem para rede viária irregular, vários lotes e 2–4 pontos de referência confirmados. Equilíbrio fidelidade/desempenho. |
| C (ambiciosa) | 480 × 480 m | 230 400 m² | Melhor cobertura territorial, mas maior custo de geometria/colisão/draw calls; só com LOD/agregação mais forte. |

**Recomendação:** começar pela **Opção B (320 × 320 m)**, com `world.halfExtent` configurável (não hardcoded a 60), e reservar estrutura para expansão por “tiles/distritos” vizinhos. A dimensão final deve ser fechada **depois** de o responsável confirmar o recorte exato no mapa (quais lotes/ruas/pontos devem caber na primeira fatia).

### 2.4 Sistema de coordenadas (a manter)
- 1 unidade = 1 metro.
- +X = Este, −X = Oeste, +Z = Sul, −Z = Norte, +Y = cima.
- Origem do mundo (0,0) = centro de referência do recorte do Prenda (a confirmar; proposta inicial: centro geográfico fornecido, projetado para plano local).
- Conversão lat/lon → plano local: **pendente** (necessita definir projeção/escala; para recorte pequeno, aproximação equiretangular local é suficiente, mas deve ser documentada).

## 3. Inventário territorial (Fase B)

### 3.1 Lotes — inventário pedido

| ID estável (proposto) | Nome | Tipo | Estado | Posição/dimensão | Fonte |
|---|---|---|---|---|---|
| `lote-01` | Lote 1 | lote residencial | **Existência confirmada em OSM; posição exata pendente** | Pendente | OSM/OpenAlfa (edifício nomeado perto da Rua dos Sertanejos / Rua Eng. Francisco Sande Lemos) |
| `lote-02` | Lote 2 | lote residencial | Existência confirmada em OSM; posição exata pendente | Pendente | OSM/OpenAlfa |
| `lote-03` | Lote 3 | lote residencial | Existência confirmada em OSM; posição exata pendente | Pendente | OSM/OpenAlfa |
| `lote-04` | Lote 4 | lote residencial | Existência confirmada em OSM; posição exata pendente | Pendente | OSM/OpenAlfa (também indicado pelo responsável) |
| `lote-05` | Lote 5 | lote residencial | Existência confirmada em OSM; posição exata pendente | Pendente | OSM/OpenAlfa |
| `lote-06` | Lote 6 | lote residencial | Existência confirmada em OSM/Mapcarta; posição aproximada pública | Aproximada: ~ −8.83455, 13.22186 (Mapcarta/OSM way 206102239) | Mapcarta/OSM |
| `lote-07` | Lote 7 | lote | Referência do responsável; não localizado em fontes públicas consultadas | Pendente | Responsável |
| `lote-08` | Lote 8 | lote residencial | Confirmado por notícia (moradores; “lotes do Prenda”) | Pendente | Jornal O País (dossier DW 2016) |
| `lote-09` | Lote 9 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-10` | Lote 10 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-11` | Lote 11 (também conhecido como “prédio dos cooperantes”) | lote residencial | Confirmado por notícia | Pendente | Jornal O País (dossier DW 2016) |
| `lote-12` | Lote 12 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-13` | Lote 13 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-14` | Lote 14 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-15` | Lote 15 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-16` | Lote 16 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-17` | Lote 17 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-18` | Lote 18 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-19` | Lote 19 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-20` | Lote 20 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-21` | Lote 21 | lote | Referência do responsável; não localizado | Pendente | Responsável |
| `lote-22` | Lote 22 | lote | Confirmado por referência pública (“Laboratório de Engenharia de Angola até ao Lote 22, no distrito urbano da Maianga”) | Pendente | Dossier DW 2016 (Jornal Economia e Finanças) |
| `lote-sujo-a` | Lote Sujo (A) | lote/área (designação local) | Referência do responsável; **não localizado** | Pendente | Responsável |
| `lote-sujo-b` | Lote Sujo (B) | lote/área (designação local) | Referência do responsável; **não localizado** | Pendente | Responsável |

### 3.2 Inconsistência de contagem (bloqueio de inventário)

**Inconsistência registada (não resolvida):**
- O responsável indicou “Lote 1 até Lote 22” (22 lotes) **+ “Dois locais conhecidos como Lote Sujo”** = 24 referências de lote/área.
- O responsável também indicou “23 lotes” numa contagem anterior e, na mensagem mais recente, listou “Lote 23 — Lote Sujo” e “Lote 24 — Lote Sujo”.
- Não é claro se:
  1. existem 22 lotes numerados + 2 “Lotes Sujos” sem número oficial (total 24 referências), ou
  2. os “Lotes Sujos” são também chamados Lote 23 e Lote 24, ou
  3. existe outra contagem local.

**Ação obrigatória antes de fechar o inventário:** o responsável deve confirmar a lista canónica (nome oficial/local, número, alcunha e se “Lote Sujo” tem número).

### 3.3 Ruas e vias (evidência pública inicial)

| ID proposto | Nome (fonte) | Tipo OSM | Estado | Observações |
|---|---|---|---|---|
| `rua-comandante-arguelles` | Rua Comandante Arguelles | primary | Nome confirmado em OSM/OpenAlfa | Eixo importante; Hospital do Prenda referenciado nesta rua (Wikimapia/Waze). |
| `rua-sagrada-esperanca` | Rua Sagrada Esperança | tertiary | Nome confirmado em OSM | — |
| `rua-engenheiro-francisco-sande-lemos` | Rua Eng Francisco Sande Lemos (OSM) | residential | **Conflito de grafia** | O responsável escreveu “Rua Eng. Francisco **Sales** Lemos”. OSM/ICIJ usam “Francisco **Sande** Lemos”. **Não alterar sem confirmação.** |
| `rua-dos-sertanejos` | Rua dos Sertanejos | residential | Confirmado OSM | Conecta com Comandante Arguelles / Militares / Mareantes / Ruados Funantes. |
| `rua-dos-militares` | Rua dos Militares | — | Confirmado OSM | — |
| `rua-dos-mareantes` | Rua dos Mareantes | — | Confirmado OSM | — |
| `rua-dos-missionarios` | Rua dos Missionários | — | Confirmado OSM | — |
| `rua-da-flora` | Rua da Flora | — | Confirmado OSM | — |
| `rua-da-8a-esquadra` | Rua da 8ª Esquadra | — | Confirmado OSM | — |
| `rua-frederico-santos` | Rua Frederico Santos | — | Confirmado OSM | Conecta com Rua Eng. Francisco Sande Lemos. |
| `rua-unidade-e-luta` | Rua Unidade e Luta | — | Confirmado OSM | — |
| `rua-dos-funantes` | Ruados Funantes (grafia OSM) | — | Confirmado OSM (grafia a confirmar) | Possível variação de grafia. |
| `rua-do-patriota` | Rua do Patriota | — | **Referência do responsável; não confirmada em OSM consultado** | Dossier menciona “Bairro Largo Patriota”; notícia menciona “Lar do Patriota, Rua 4”. Confirmar se é a mesma referência. |
| `rua-do-pedrofo` | Rua do Pedrofo | — | **Não confirmada** | Pedido do responsável; localizar no mapa. |
| (outras) | Vias sem nome visível | — | Pendente | OSM mostra malha parcial; Google Maps/satélite necessário. |

### 3.4 Pontos de referência / POIs

| ID proposto | Nome | Tipo | Estado | Evidência / nota |
|---|---|---|---|---|
| `poi-campo-do-felicio` | Campo do Felício | espaço desportivo/comunitário | **Pendente de localização** | Referência do responsável. Não localizado nas fontes consultadas. |
| `poi-hospital-do-prenda` | Hospital do Prenda | saúde | **Existência confirmada; posição aproximada pública** | OSM/Wikimapia/Waze/Mapcarta: Rua Comandante Arguelles; Wikimapia ~ −8.8325, 13.224166. Confirmar footprint/entrada. |
| `poi-igreja-metodista-redentor` | Igreja Metodista da Redentor do Prenda | religião | **Pendente** | Referência do responsável. Confirmar nome completo e localização. |
| `poi-catambor` | Catambor | zona/musseque/referência local | Existência confirmada como área; limites pendentes | Mencionado em tese/relatório urbanístico (perto do Prenda/Chabá). Não confundir com lote/rua. |
| `poi-massulo` | Massulo | referência local | **Pendente** | Não confirmado. |
| `poi-posto-15` | Posto 15 | referência local | **Pendente** | Não confirmado. |
| `poi-bangacomo` | Bangaçomo | referência local | **Pendente** | Não confirmado. |
| `poi-paixao` | Paixão | referência local | **Pendente** | Não confirmado. |
| `poi-monte` | Monte | referência local/toponímica | **Pendente** | Não confirmado (nome genérico; precisa contexto local). |
| `poi-mesquita-do-prenda` | Mesquita do Prenda | religião | Confirmada em OSM/Mapcarta (perto do Lote 6/Hospital) | Não estava na lista do utilizador, mas é referência útil; incluir só se validada pelo responsável. |
| `poi-magnite` | Magnite | edifício/referência | Confirmada em OSM | Idem. |

## 4. Mapa territorial preliminar (ESQUEMÁTICO — NÃO GEORREFERENCIADO)

> **Aviso:** diagrama conceptual para discussão. Não representa posições reais, distâncias reais nem orientação final.

```text
                         (Norte / −Z)

              +---------------------------------------------------+
              |                 ÁREA A CONFIRMAR                  |
              |                                                   |
              |   [Catambor?]        [Hospital do Prenda?]        |
              |                         (ref. pública)            |
              |                                                   |
              |   [Lote ?]   [Lote ?]   [Rua Comandante Arguelles?]
              |       \         |         /====================   |
              |        \        |        /                        |
              |   [Lote 1?]-[Lote 2?]-[Lote 3?]-[Lote 4?] ...    |
              |         \      |      /     (sequência/posição    |
              |          \     |     /       REAL PENDENTE)       |
              |   [Rua Eng. Francisco S./Sales Lemos ?]          |
              |                 |                                 |
              |   [Campo do Felício?]   [Igreja Metodista?]      |
              |                 |                                 |
              |   [Posto 15?]  [Massulo?]  [Bangaçomo?]          |
              |                 |                                 |
              |      [Lote Sujo A?]     [Lote Sujo B?]           |
              |            (contagem/nomes a confirmar)           |
              |                                                   |
              +---------------------------------------------------+
    (Oeste −X)                         centro ref. aprox. (-8.837545,13.211497)                         (Este +X)

                         (Sul / +Z)

LEGENDA: [?] = existência/posição pendente de validação. Linhas = vias a confirmar.
```

## 5. Proposta de divisão em zonas (para dados)

Zonas propostas (IDs estáveis; limites reais pendentes):

| Zona ID | Nome provisório | Função dominante | Conteúdo esperado |
|---|---|---|---|
| `zona-lotes-centrais` | Lotes centrais | residencial coletivo | lotes numerados confirmados, acessos, muros, comércio de rés-do-chão |
| `zona-lotes-sujo` | Zona dos Lotes Sujos | residencial/comunitária mista | 2 áreas “Lote Sujo” (nomes/limites a confirmar) |
| `zona-eixo-comandante-arguelles` | Eixo Comandante Arguelles | via principal/serviços | corredor viário, transporte informal, comércio, acesso ao hospital |
| `zona-servicos-saude` | Área do Hospital do Prenda | serviço público | hospital (POI), acessos, estacionamento/espera |
| `zona-campo-felicio` | Área do Campo do Felício | desporto/comunidade | campo, bancadas/muros, circulação (a confirmar) |
| `zona-igreja-redentor` | Área da Igreja Metodista | religião/comunidade | igreja, espaço envolvente (a confirmar) |
| `zona-comercio-local` | Comércio de proximidade | comércio | bancas, lojas, oficinas, esquinas ativas (distribuição pendente) |
| `zona-transicao` | Transição/limite do recorte | borda | limite jogável, remate visual, expansão futura |

## 6. Direção visual e arquitetónica (Prenda)

Princípios obrigatórios (a aplicar só após aprovação do plano):
- **Não** reutilizar a distribuição do bairro Nova Esperança.
- Tipologias mistas: casas térreas, prédios coletivos de vários pisos (lotes), construções progressivas, anexos, quintais, muros altos, portões metálicos, varandas, estendais (decorativos), caixas de água.
- Materiais com desgaste realista: reboco pintado/desgastado, betão aparente, blocos, zinco/chapas, telha, metal pintado/oxidado, madeira, pavimento irregular.
- Ruas orgânicas/irregulares conforme mapa real; passeios descontínuos onde fizer sentido.
- Comércio de proximidade: mercearias, bancas, oficinas, bares/esplanadas simples (nomes fictícios, sem marcas reais).
- Equipamentos comunitários/religiosos/saúde conforme confirmação.
- Vegetação urbana: árvores de sombra, mangueiras/bananeiras/palmeiras pontuais, arbustos de quintal (com moderação).
- Evitar: grelha perfeita, repetição de fachadas, cidade “limpa” genérica, estética europeia/americana.

## 7. Estratégia técnica de substituição (sem implementar agora)

### 7.1 Preservar
- Three.js + Vite + TS strict + Vitest.
- `MaterialLibrary`, `StaticMeshBuilder`, `LightingSystem`, `SceneManager`.
- `StaticCollisionWorld` / `CameraCollision` / `PhysicsWorld` (contrato).
- `Player*`, `CameraController`, presets gráficos, debug handle DEV.
- Pipeline de testes/build.

### 7.2 Substituir / evoluir
| Atual | Problema | Mudança proposta |
|---|---|---|
| `src/data/world/bairro-nova-esperanca.ts` | Nome/identidade fictícia; dados específicos | Criar `src/data/world/prenda.ts` (ou `prenda/` modular) com `WorldData` do Prenda; manter arquivo antigo só como referência histórica até migração aprovada, depois remover/arquivar. |
| `WorldBuilder` importa `WORLD_DATA` direto | Acoplamento a bairro | Injetar `WorldData` (já suporta) e mover seleção para `Game`/config; remover `GROUND_PATCHES` hardcoded (passar para dados). |
| `Game.ts` importa `PLAYER_START` do bairro | Acoplamento | Receber spawn a partir do `WorldData`/config ativa. |
| `RoadSystem` só `ns/ew` | Não representa ruas orgânicas | Evoluir para segmentos/polilinhas (`RoadSegment {from,to,width,...}`) ou grelha de segmentos axis-aligned curtos; manter compatibilidade com testes antigos durante migração. |
| `computeRoadLayout` assume corredores ortogonais | Cruzamentos reais não ortogonais | Nova camada “road graph” simplificada para Prenda (faseada). |
| `BuildingDefinition` com `facing` N/S/E/W + footprint AABB | Limitado mas utilizável | Manter para primeira fatia (simplificação aceitável) com rotação/facing aproximado; avaliar polígonos em fase futura. |
| `GROUND_PATCHES` em `WorldBuilder` | Dados de bairro no código | Mover para `WorldData.groundPatches`. |
| Nomes “district/neighborhood” | OK | Generalizar para `district/neighborhood` neutro; valor = Prenda. |

### 7.3 Modelo de dados proposto (evolução)

```ts
// Conceitual (não implementar antes de aprovação)
interface DistrictData {
  id: 'prenda';
  name: 'Prenda';
  city: 'Luanda';
  country: 'Angola';
  centerGeo: { lat: number; lon: number };
  bounds: { minX:number; maxX:number; minZ:number; maxZ:number };
  spawn: { x:number; z:number; facingYaw:number };
}

interface ZoneDef { id:string; name:string; kind:string; rect?:Rect; polygon?:Point2[]; status:'confirmed'|'pending'; notes?:string; }
interface LotDef { id:string; name:string; zoneId:string; kind:string; rect?:Rect; polygon?:Point2[]; status:'confirmed'|'pending'; source?:string; }
interface RoadDefV2 { id:string; name:string; status:'confirmed'|'pending'; kind:'primary'|'secondary'|'tertiary'|'residential'|'path'|'unknown'; segments: {from:Point2; to:Point2; width:number; sidewalkWidth?:number;}[]; }
interface PoiDef { id:string; name:string; kind:string; position?:Point2; zoneId?:string; status:'confirmed'|'pending'; source?:string; notes?:string; }
```

Regra: todos os IDs estáveis; nada de nomes/coords espalhados no código de construção.

### 7.4 Migração segura
1. Criar `prenda.ts` com estrutura e dados confirmados/pendentes (sem apagar Nova Esperança).
2. Adaptar `WorldBuilder`/`Game` para aceitar dados injetados + mover ground patches para dados.
3. Introduzir RoadSystem v2 compatível (ou adaptador).
4. Trocar fonte ativa para Prenda.
5. Atualizar testes para novo dataset + manter testes de sistemas genéricos.
6. Só depois remover/renomear artefactos Nova Esperança.

## 8. Plano de testes e validação visual

- **Testes de dados:** IDs únicos, lotes 1–22 + 2 Lote Sujo presentes, nenhum POI confirmado com coords fictícias, spawn dentro dos limites, ruas sem segmentos degenerados.
- **Testes geométricos:** edifícios/props dentro dos limites; sem sobreposição edifício×rua/passeio; marcas/meshes dentro do distrito.
- **Testes de navegação:** spawn livre; caminhada em eixos principais; subida/descida de passeios; bloqueio por edifícios/muros; limites.
- **Regressão:** suites existentes de física/câmara/materiais/qualidade/player (adaptadas aos novos dados).
- **Validação visual real (browser):** capturas de ruas principais, área dos lotes, POIs confirmados, spawn, colisão, oclusão de câmara, 3 presets.
- **Critério de fidelidade:** só marcar “fiel” o que tiver referência confirmada (mapa/foto/utilizador). Itens pendentes permanecem marcados.

## 9. Estimativa de impacto no desempenho

| Item | Impacto estimado | Mitigação |
|---|---|---|
| Aumentar 120→320 m | +~7× área; mais meshes se densidade igual | Controlar densidade; fundir por material; instanciar repetíveis (candeeiros/postes) |
| Ruas irregulares (mais segmentos) | +geometria de passeios/lancis | Simplificar traçado (segmentos retos poucos), fundir |
| Mais lotes/edifícios | +draw calls/triângulos/colisores | LOD por distância, fachadas simplificadas no Low, colisores só em volumes relevantes |
| Props/vegetação | moderado | fusão por material, `foliageDetail` efetivo, limites por zona |
| Sombras | custo fixo do mapa (já estático) | manter 512/1024/2048; Low sem sombras |

**Meta:** manter ≥30 FPS em Low na Iris Xe; 60 FPS em Medium onde já se observou. Medir antes/depois com `renderer.info`.

## 10. Informações que preciso do responsável (bloqueios)

1. **Confirmar contagem/nomes dos lotes:** 1–22 + 2 Lotes Sujos = como se chamam exatamente? “Lote 23/24” são nomes oficiais ou apenas internos?
2. **Posição/ordem dos lotes** (mapa desenhado, foto aérea anotada, ou lista por rua).
3. **Recorte da primeira fatia** (quais ruas/lotes/POIs devem caber nos primeiros 320×320 m).
4. **Confirmação de grafias:** “Rua Eng. Francisco **Sales** Lemos” (utilizador) vs “Sande Lemos” (OSM).
5. **Localização de:** Campo do Felício, Posto 15, Rua do Pedrofo, Bangaçomo, Paixão, Monte, Massulo, Igreja Metodista da Redentor do Prenda, Rua do Patriota.
6. **Referências visuais locais:** fotos/vídeos dos lotes, ruas, campo, hospital, igreja, fachadas típicas, muros/portões, comércio.
7. **Ponto de nascimento** preferido do jogador.
8. Confirmar se “Mesquita do Prenda” / “Magnite” / outros POIs OSM devem entrar.

## 11. Critério de prontidão para implementação

Só iniciar reconstrução quando:
- [ ] recorte geográfico aprovado;
- [ ] lista canónica de lotes aprovada;
- [ ] ruas principais do recorte confirmadas;
- [ ] pelo menos 3 POIs confirmados com posição;
- [ ] dimensão do mapa aprovada;
- [ ] estratégia de migração técnica aprovada.

---
*Documento preliminar gerado na Fase C. Sem alterações de código/geometria do jogo.*