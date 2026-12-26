# Known Issues / Limitations — Stage 1

## Limitações esperadas (não bugs)
- Não existe gameplay (movimento, NPCs, missões, economia, UI de jogo).
- Cena é apenas fundação técnica (chão/procedural simples).
- Sem assets externos 3D/áudio.
- Sem persistência/save-load.
- Sem testes E2E browser automatizados (Playwright não instalado).

## Riscos técnicos observados
- Espaço em disco baixo no ambiente (~11 GB livres no C: no momento da auditoria).
- GPU integrada (Iris Xe): desempenho deve ser validado com cenas mais complexas nas próximas etapas.

## A validar após instalação/execução
- Execução real no browser local (WebGL) nesta máquina.
- Performance inicial (FPS) no browser usado pelo developer.
