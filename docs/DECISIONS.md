# Decisions — ANGOLA LIFE

## Stage 0 / Stage 1

### D-001 — Localização do projeto
- **Decisão:** criar projeto em `C:\Users\us\Documents\Default Project\angola-life`.
- **Motivo:** pasta irmã de `re-lab`, evita poluir `C:\Users\us` (home).

### D-002 — Stack mínima Stage 1
- **Decisão:** Vite + TypeScript + Three.js + Vitest.
- **Motivo:** cumprir manual com menor peso e sem dependências desnecessárias.
- **Não incluído:** Rapier, Playwright browsers, assets externos.

### D-003 — Scaffold manual
- **Decisão:** criar ficheiros manualmente (sem `npm create vite` interativo).
- **Motivo:** controlo total, evitar prompts/ficheiros inesperados.

### D-004 — WebGL check antes do renderer
- **Decisão:** verificar WebGL num canvas de probe (não o canvas principal).
- **Motivo:** evitar problemas de contexto preso ao canvas antes do Three.js.

### D-005 — Sem módulos de gameplay no Stage 1
- **Decisão:** criar estrutura de pastas, mas não implementar sistemas de gameplay/placeholders enganosos.
- **Motivo:** cumprir regra de não simular funcionalidades.

### D-006 — Monitor FPS dev-only
- **Decisão:** FPS overlay apenas em `import.meta.env.DEV`.
- **Motivo:** útil para otimização sem poluir build de produção.

### D-007 — Sem sombras dinâmicas no Stage 1
- **Decisão:** iluminação simples sem shadow map.
- **Motivo:** reduzir custo GPU na base; sombras serão avaliadas quando houver conteúdo real.
