CREATE TABLE public.supplements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  dosage text,
  notes text,
  start_date date NOT NULL,
  end_date date,
  deleted_on date,
  created_at timestamptz NOT NULL DEFAULT now()
);
COMMENT ON COLUMN public.supplements.deleted_on IS 'Dia local da exclusão. O suplemento deixa de gerar doses a partir desse dia; os registros anteriores permanecem.';
CREATE INDEX supplements_user_idx ON public.supplements (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supplements TO authenticated;
GRANT ALL ON public.supplements TO service_role;
ALTER TABLE public.supplements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own supplements" ON public.supplements FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.supplement_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  supplement_id uuid NOT NULL REFERENCES public.supplements(id) ON DELETE CASCADE,
  valid_from date NOT NULL,
  weekdays smallint[] NOT NULL DEFAULT '{}',
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (supplement_id, valid_from)
);
COMMENT ON TABLE public.supplement_schedules IS 'Programação do suplemento válida a partir de valid_from (0 = segunda ... 6 = domingo). A programação de um dia é a linha mais recente com valid_from <= dia; mudanças nunca alteram dias anteriores.';
CREATE INDEX supplement_schedules_user_idx ON public.supplement_schedules (user_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supplement_schedules TO authenticated;
GRANT ALL ON public.supplement_schedules TO service_role;
ALTER TABLE public.supplement_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own supplement schedules" ON public.supplement_schedules FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.supplement_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  supplement_id uuid NOT NULL REFERENCES public.supplements(id) ON DELETE CASCADE,
  log_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('taken', 'missed')),
  confirmed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (supplement_id, log_date)
);
CREATE INDEX supplement_logs_user_date_idx ON public.supplement_logs (user_id, log_date DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supplement_logs TO authenticated;
GRANT ALL ON public.supplement_logs TO service_role;
ALTER TABLE public.supplement_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own supplement logs" ON public.supplement_logs FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.meal_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  log_date date NOT NULL,
  meal text NOT NULL CHECK (meal IN ('breakfast', 'lunch', 'snack', 'dinner')),
  status text CHECK (status IN ('correct', 'free', 'off')),
  note text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, log_date, meal)
);
COMMENT ON COLUMN public.meal_logs.status IS 'correct = conforme o plano, free = refeição livre, off = fora do planejado; nulo = pendente (só observação).';
GRANT SELECT, INSERT, UPDATE, DELETE ON public.meal_logs TO authenticated;
GRANT ALL ON public.meal_logs TO service_role;
ALTER TABLE public.meal_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own meal logs" ON public.meal_logs FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.meal_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  week_start date NOT NULL,
  breakfast integer NOT NULL CHECK (breakfast BETWEEN 0 AND 7),
  lunch integer NOT NULL CHECK (lunch BETWEEN 0 AND 7),
  snack integer NOT NULL CHECK (snack BETWEEN 0 AND 7),
  dinner integer NOT NULL CHECK (dinner BETWEEN 0 AND 7),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, week_start)
);
COMMENT ON TABLE public.meal_goals IS 'Metas de dias por semana para cada refeição, válidas a partir de week_start (segunda-feira local). A meta de uma semana é a linha mais recente com week_start <= semana.';
GRANT SELECT, INSERT, UPDATE, DELETE ON public.meal_goals TO authenticated;
GRANT ALL ON public.meal_goals TO service_role;
ALTER TABLE public.meal_goals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own meal goals" ON public.meal_goals FOR ALL TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));