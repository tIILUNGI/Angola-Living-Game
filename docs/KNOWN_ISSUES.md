# Known Issues / Limitations — estado atual (pós-Stage 3, versão 0.3.0)

## Limitações esperadas (não bugs)
- Existe **um** bairro de 120 × 120 m (Bairro Nova Esperança). Novos bairros/zonas ainda não têm registo próprio; `WorldBuilder` constrói um distrito a partir de `WorldData`, e a arquitetura está preparada para acrescentar módulos de dados/zonas sem reescrever o motor.
- Sem NPCs, veículos, trânsito, missões, economia, inventário, lojas funcionais, interiores, menus de jogo ou save/load (Stage 4+).
- Edifícios sem interiores: janelas com vidro opaco e portas fechadas; não há entrada funcional. Portões dos quintais são fechados.
- Sem assets externos 3D/áudio; personagem, edifícios, vegetação, texturas e letreiros são procedurais.
- Sem ciclo dia/noite completo: iluminação fixa de dia seco angolano, embora os parâmetros estejam centralizados em `LightingConfiguration` para futuros ajustes.
- Sem gamepad, toque ou remapeamento de teclas.

## Comportamento da câmara (limitações conhecidas)
- A oclusão usa caixas AABB das **paredes estruturais** dos 11 edifícios e dos volumes grandes (quiosque, 3 contentores, 3 bancas, fonte — 19 caixas no total). Muros de quintal, postes, candeeiros, bancos e restante mobiliário não são ocultadores. Beirais, varandas, alpendres e toldos não têm caixas próprias: a câmara pode atravessar visualmente uma grade de varanda ou um beiral quando orbita a ~4 m de altura junto a uma fachada.
- Quando o jogador está **encostado a uma parede** e o utilizador roda a câmara para o lado da parede (atrás do jogador), a câmara é aproximada até ao alvo (fica muito perto da cabeça/corpo; o near plane de 0,1 m pode cortar parte do modelo). É o comportamento seguro para não atravessar a parede; não existe ainda fade/semi-transparência do personagem nem distância mínima com desvio lateral.
- Copas de árvores, candeeiros e outro mobiliário pequeno não são ocultadores: a câmara pode atravessá-los.
- Não há colisão da câmara contra o solo além do limite y ≥ 0,3 m (não existem telhados acessíveis).

## Visual / conteúdo
- As copas das árvores e os arbustos são esferas procedurais agregadas (estilizadas em comparação com fachadas e materiais); a palmeira é procedural.
- O campo `foliageDetail` dos presets gráficos (0,6 / 0,85 / 1,0) ainda **não é consumido** pela vegetação (cada tipo é uma malha fundida única). Fica reservado para quando houver vegetação instanciada/detalhada.
- A fonte tem água animada por shader simples e 4 cortinas de água finas; não há partículas nem som.
- Os letreiros usam `CanvasTexture` 512×112 no browser; em Node (testes) é usado um fallback 4×4. A legibilidade depende da fonte do sistema.
- Personagem ainda é a do Stage 2 (rig procedural provisório).

## Observações técnicas
- **Build:** `dist/assets/index-*.js` tem 589,43 kB minificado (154,55 kB gzip), acima do aviso de 500 kB do Vite — dominado pelo Three.js; não é erro. O build inclui sourcemap de ~3,15 MB (`dist/` total ≈ 3,7 MB). Code-splitting/`manualChunks` e remoção de sourcemap em produção ficam para etapa posterior.
- **Desempenho:** 60 FPS (limitado por vsync) nos presets Baixa/Média/Alta na Intel Iris Xe do ambiente de teste, incluindo a vista aérea (244 chamadas de desenho, ~208 mil triângulos). Não foram medidos frametimes percentis, tempo de GPU nem VRAM; outros browsers/hardware mais fracos não foram testados.
- **Memória:** apenas JS heap medido (~35,7 MB usados, ~70,1 MB totais em High); VRAM não medida.
- **npm audit:** não reexecutado no Stage 3 (nenhuma dependência nova; última verificação: 0 vulnerabilidades).
- **Disco:** espaço livre limitado (~11 GB no C: na auditoria inicial); capturas de validação comprimidas em JPEG (~2,9 MB).
- **Servidor de desenvolvimento:** expõe `window.__ANGOLA_DEBUG__` apenas em `import.meta.env.DEV`; o build de produção foi verificado e não expõe o handle.

## A validar
- Comportamento tátil (feel) da câmara com rato real + Pointer Lock em ecrã inteiro, incluindo ocultação em esquinas e varandas.
- Leitura dos letreiros e densidade de texturas em monitores de alta densidade (pixel ratio efetivo limitado pelo DPR e pelo preset).
- Desempenho em dispositivos abaixo da Iris Xe (ex.: GPUs integradas mais antigas) e em resoluções > 1080p no preset Alto.
