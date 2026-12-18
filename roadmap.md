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
- [ ] Ideias para depois, todas grátis: metas pessoais e avaliação corporal (dariam XP extra no briefing); precisam de tabela nova, criada pelo Lovable.
- Descartado por custo: foto com IA (rótulo de suplemento e prato). A IA do Lovable consome créditos; o app fica 100% grátis por enquanto.
