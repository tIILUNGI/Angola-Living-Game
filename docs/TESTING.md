# Testing — ANGOLA LIFE

## Stage 1 — estratégia
Testes mínimos e reais para a fundação (sem framework de browser pesado).

## Configuração
- Runner: Vitest
- Ambiente: `node`
- Comando: `npm run test`
- Typecheck: `npm run typecheck`

## Testes implementados
- `tests/core/GameConfiguration.test.ts`
  - valida identidade do projeto/configuração padrão
  - valida limites de renderização (pixel ratio/delta/câmara/fog)
- `tests/utils/WebGL.test.ts`
  - valida comportamento quando `window`/`document` não existem
  - valida falha quando contexto WebGL não é criado
  - valida sucesso quando contexto WebGL existe

## O que não foi testado automaticamente (Stage 1)
- Renderização visual real no browser (depende de GPU/WebGL no ambiente)
- Interação de gameplay (não existe no Stage 1)
- Testes E2E Playwright (não instalados por restrição de dependências/disco)

## Validação manual recomendada
1. `npm run dev`
2. Abrir URL local
3. Confirmar cena 3D visível (chão + céu/fog + câmara)
4. Redimensionar janela e confirmar ajuste
5. Confirmar contador FPS (dev)
6. Simular ausência de WebGL (quando aplicável) para ver mensagem de erro
