# ANGOLA LIFE

Simulador de vida urbana em mundo aberto 3D inspirado na realidade quotidiana de Luanda, Angola — focado em mobilidade, rotina, trabalho, economia local e vida de bairro.

> **Estado:** protótipo jogável em desenvolvimento ativo (Prenda, Luanda).  
> **Stack:** Three.js + TypeScript + Vite (motor próprio, sem Unity/Unreal).

## Visão

**ANGOLA LIFE** é um projeto de simulação de vida em contexto angolano. A experiência combina exploração a pé, veículos, trânsito urbano, NPCs com rotinas e um sistema de vida (necessidades, economia, habitação e emprego) numa fatia jogável do bairro da Prenda.

## Funcionalidades atuais

### Mundo
- **Prenda (Luanda)** construída de forma *data-driven* (`src/data/world/prenda.ts`) com lotes, marcos, vias e referências geográficas aproximadas.
- Rede viária usada por navegação e tráfego.
- Iluminação dia/noite, candeeiros, materiais procedurais e presets de qualidade (**Baixa / Média / Alta**).

### Jogador e controlos
- Movimento em terceira pessoa (andar/correr/saltar), câmara orbit/seguimento e colisão física.
- Interação contextual com pontos do mundo (ex.: mapa, cantina/loja, interior/casa).

### Veículos e trânsito
- Física própria de veículos (aceleração/travagem/derrapagem/dano), entrada/saída e condução.
- Tráfego AI na rede viária (veículos privados/táxi/wawa/autocarro/camião) com paragens simples e ocupantes.
- Semáforos/sinais e regras básicas de paragem (incluindo paragem perante peões/jogador).
- HUD de veículo e minimapa/navegação.

### NPCs
- NPCs com rotinas, estados e reações básicas ao ambiente/trânsito.
- Suporte a atravessamentos e contexto de sinais de peões.

### Simulação de vida (LifeSim)
- Necessidades do jogador (saúde, energia, fome, hidratação, higiene, conforto).
- Economia em **AOA** (dinheiro, banco, transações), inventário e consumo.
- Habitação (renda/compra), emprego/salário e objetivos.
- Painel de vida (Tab) com estado, inventário, finanças, habitação, emprego e objetivos.
- Persistência local (save/load no browser).

### Qualidade e desempenho
- Presets **LOW / MEDIUM / HIGH** (`1/2/3`).
- LOW como padrão para máquinas modestas.
- Testes automatizados com Vitest (física/veículos/trânsito/ocupantes/sistemas).

## Controlos

| Tecla | Ação |
|---|---|
| `W` `A` `S` `D` | Mover |
| `Shift` | Correr |
| `Espaço` | Saltar / (contexto veículo) |
| `E` | Interagir / entrar-sair de veículo |
| `M` | Mapa |
| `Tab` | Painel de vida |
| `1` `2` `3` | Qualidade gráfica: Baixa / Média / Alta |
| `Esc` | Libertar cursor / fechar painéis |
| Rato | Rodar câmara (pointer lock) |

> Nota: alguns controlos/interações dependem do contexto (a pé, no veículo, em UI).

## Requisitos

- Node.js 18+ (recomendado 20+)
- npm

## Como executar

```bash
npm install
npm run dev
```

Build e verificações:

```bash
npm run typecheck
npm run test
npm run build
```

## Estrutura do projeto (resumo)

```text
src/
  core/            # loop principal e orquestração do jogo
  world/           # construção do mundo e colisão/câmara
  data/world/      # dados do mapa (Prenda)
  environment/     # estrada, edifícios, props, iluminação
  player/          # controlador, movimento, necessidades
  npc/             # NPCs, rotinas, animação, reações
  vehicles/        # veículos, física, dano, rendering
  traffic/         # tráfego AI e semáforos
  systems/         # navegação, LifeSim, perfis de qualidade, etc.
  interface/       # HUD, mapa, menus, painel de vida
  styles/          # estilos UI
docs/              # GDD, arquitetura, roadmap, QA, decisões
tests/             # testes Vitest
```

## Documentação

- `docs/GDD.md` — Game Design Document
- `docs/ARCHITECTURE.md` — arquitetura técnica
- `docs/ROADMAP.md` — roadmap
- `docs/TESTING.md` — testes/QA
- `docs/DECISIONS.md` — decisões técnicas
- `docs/KNOWN_ISSUES.md` — limitações conhecidas
- `docs/CHANGELOG.md` — histórico de mudanças

## Estado e limitações

Este é um protótipo em evolução. Algumas áreas (IA de trânsito, animações sentadas, polimento visual, conteúdo de missões/economia e validação visual completa) ainda estão em iteração.

## Repositório

https://github.com/tIILUNGI/Angola-Living-Game
