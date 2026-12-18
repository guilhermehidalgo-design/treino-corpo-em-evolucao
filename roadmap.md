# Roadmap

- [ ] Testar no navegador as telas antigas (ficha, registrar treino, histórico, progressão, peso).
- [x] Etapas 2 e 3 (Suplementação e Alimentação): telas `/suplementacao` e `/alimentacao`, as duas abas na barra inferior e os cards "Suplementação de hoje" e "Alimentação de hoje" no Início. Testado no navegador (celular 375 px).
- [x] Calendários com verde, amarelo, vermelho e cinza, como no briefing (`src/components/tone-calendar.tsx`).
- [x] Metas alimentares: só a refeição correta cumpre a meta. A refeição livre continua sendo um registro válido e não conta como erro.
- [x] Conquistas (Hall of Fame) em `/conquistas`: 73 medalhas em 8 categorias, 6 raridades, XP, 20 níveis, medalha exclusiva do nível 20, coleção, níveis, Minha Jornada, recordes, detalhe da medalha e aviso de medalha nova ou de nível (uma vez por aparelho). Card de nível no Início e atalho no Perfil.
  - Tudo é calculado a partir dos registros (`src/lib/achievements.ts`, testes em `src/test/achievements.test.ts`): sem tabelas novas, sem medalha duplicada, e excluir um registro tira o XP e a medalha ligados a ele.
  - Adaptações por falta de dado: "Três Metas, Um Mês" conta metas semanais de treino, alimentação (todas as refeições) e suplementação (90%). "Além da Rotina" conta 3 fichas diferentes no mês. Madrugador e Coruja usam a hora em que o treino começou a ser preenchido.
  - A data de nascimento (medalha do aniversário) fica nos dados da conta de login (`user_metadata.birth_date`), sem mudar o banco. A idade passa a vir dela.
  - Não testado no navegador: salvar a data de nascimento.
- [x] Corrida em `/corrida` (inspirada no Strava, sem integração): registrar corrida (título, distância, tempo; pace calculado), semana com meta de km e barras das últimas 12 semanas, lista de atividades, calendário com os km de cada dia, progresso do mês contra o mesmo período do mês anterior, km por mês e recordes de 1, 3, 5, 10, 21 e 42 km. Meta semanal de km no Perfil e card "Corrida da semana" no Início. Testado no navegador (390 px).
  - Sem tabela nova (créditos do Lovable esgotados): a corrida é gravada como um treino com um único item marcado `__corrida__` (repetições = segundos, peso = km). `src/lib/data.ts` separa corrida e musculação, então nenhuma tela de musculação ou conquista vê corrida. Meta de km e recordes informados ficam em `user_metadata` (`run_goals`, `run_records`). Se um dia houver créditos, dá para migrar para uma tabela `runs` própria.
  - Corrida registrada na distância exata (até 2% acima) vira recorde sozinha quando é mais rápida que o informado.
- [x] Barra de baixo com 5 abas: Início, Treinos, Corrida, Nutrição, Perfil. Histórico virou botão no topo de Treinos; Suplementação e Alimentação ficaram juntas em Nutrição, com uma chave no topo.
- [ ] Ideias para depois, todas grátis: metas pessoais e avaliação corporal (dariam XP extra no briefing); precisam de tabela nova, criada pelo Lovable.
- Descartado por custo: foto com IA (rótulo de suplemento e prato). A IA do Lovable consome créditos; o app fica 100% grátis por enquanto.
