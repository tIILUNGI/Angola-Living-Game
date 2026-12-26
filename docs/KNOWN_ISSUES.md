# Known Issues / Limitations — estado atual (pós-Stage 2)

## Limitações esperadas (não bugs)
- Não existe cidade/mapa: apenas plano de chão com grelha e limites invisíveis de ±40 m.
- Sem NPCs, missões, economia, inventário, lojas, menus de jogo ou save/load (Stage 4+).
- Sem assets externos 3D/áudio; personagem e animações são procedurais (provisórias).
- Animações procedurais são poses diretas por estado, sem blending entre animações nem root motion.
- A câmara não colide com edifícios/geometria (não existem edifícios ainda); apenas limita a altura mínima a 0,3 m.
- Pointer Lock depende de ativação do utilizador; existe fallback por arrastar com o botão esquerdo.
- Sem suporte a gamepad, toque ou remapeamento de teclas.
- Física cinemática simples (chão plano + limites); sem colisão com obstáculos ou rampas.
- Sem testes E2E Playwright (não instalado por restrição de dependências/disco).

## Observações técnicas
- **Build:** Vite avisa que o chunk JS principal tem 502,92 kB minificado (127,75 kB gzip), acima do limite de aviso de 500 kB. É dominado pelo Three.js; não é erro. Otimização/code-splitting avaliados em etapa posterior.
- **npm audit:** 0 vulnerabilidades após upgrade para `vitest@4.1.12`.
- **Disco:** espaço livre continua limitado (~11 GB no C: na auditoria inicial).
- **GPU:** Intel Iris Xe integrada; 60 FPS observados no browser de teste em cena leve (vsync). Validar em outros browsers/hardware.

## A validar
- Comportamento tátil (feel) do movimento/câmara com rato real e Pointer Lock em ecrã inteiro.
- Experiência em ecrãs de alta densidade (pixel ratio limitado a 2).
