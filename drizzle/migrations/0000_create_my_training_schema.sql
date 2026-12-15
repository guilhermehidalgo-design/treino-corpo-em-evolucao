CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  age integer,
  height_cm numeric(5,1),
  last_progress_exercise_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own profile select" ON public.profiles FOR SELECT TO authenticated USING (id = (select auth.uid()));
CREATE POLICY "Own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = (select auth.uid()));
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE TO authenticated USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exercises_user_id_idx ON public.exercises (user_id);

CREATE TABLE public.workout_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workout_templates_user_id_idx ON public.workout_templates (user_id);

CREATE TABLE public.template_exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  template_id uuid NOT NULL REFERENCES public.workout_templates(id) ON DELETE CASCADE,
  exercise_id uuid NOT NULL REFERENCES public.exercises(id) ON DELETE CASCADE,
  position integer NOT NULL DEFAULT 0
);
CREATE INDEX template_exercises_user_id_idx ON public.template_exercises (user_id);
CREATE INDEX template_exercises_template_id_idx ON public.template_exercises (template_id, position);
CREATE INDEX template_exercises_exercise_id_idx ON public.template_exercises (exercise_id);

CREATE TABLE public.workouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  template_id uuid REFERENCES public.workout_templates(id) ON DELETE SET NULL,
  template_name text NOT NULL,
  workout_date date NOT NULL,
  performed_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX workouts_user_date_idx ON public.workouts (user_id, workout_date DESC, performed_at DESC);
CREATE INDEX workouts_template_id_idx ON public.workouts (template_id);

CREATE TABLE public.workout_exercises (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  workout_id uuid NOT NULL REFERENCES public.workouts(id) ON DELETE CASCADE,
  exercise_id uuid REFERENCES public.exercises(id) ON DELETE SET NULL,
  exercise_name text NOT NULL,
  position integer NOT NULL DEFAULT 0
);
CREATE INDEX workout_exercises_user_id_idx ON public.workout_exercises (user_id);
CREATE INDEX workout_exercises_workout_id_idx ON public.workout_exercises (workout_id, position);
CREATE INDEX workout_exercises_exercise_id_idx ON public.workout_exercises (exercise_id);

CREATE TABLE public.workout_sets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  workout_exercise_id uuid NOT NULL REFERENCES public.workout_exercises(id) ON DELETE CASCADE,
  set_number integer NOT NULL,
  reps integer NOT NULL CHECK (reps > 0),
  weight_kg numeric(6,2) NOT NULL CHECK (weight_kg >= 0)
);
CREATE INDEX workout_sets_user_id_idx ON public.workout_sets (user_id);
CREATE INDEX workout_sets_workout_exercise_id_idx ON public.workout_sets (workout_exercise_id, set_number);

CREATE TABLE public.weight_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  entry_date date NOT NULL,
  weight_kg numeric(5,2) NOT NULL CHECK (weight_kg > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX weight_entries_user_date_idx ON public.weight_entries (user_id, entry_date DESC, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.exercises, public.workout_templates, public.template_exercises, public.workouts, public.workout_exercises, public.workout_sets, public.weight_entries TO authenticated;
GRANT ALL ON public.exercises, public.workout_templates, public.template_exercises, public.workouts, public.workout_exercises, public.workout_sets, public.weight_entries TO service_role;

ALTER TABLE public.exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.template_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workout_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.weight_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own exercises" ON public.exercises FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own templates" ON public.workout_templates FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own template exercises" ON public.template_exercises FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own workouts" ON public.workouts FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own workout exercises" ON public.workout_exercises FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own workout sets" ON public.workout_sets FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Own weight entries" ON public.weight_entries FOR ALL TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''))
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.save_workout(
  p_id uuid, p_template_id uuid, p_template_name text,
  p_workout_date date, p_performed_at timestamptz, p_exercises jsonb
) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  v_id uuid; v_ex jsonb; v_we uuid; v_set jsonb; v_n integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  IF p_id IS NULL THEN
    INSERT INTO workouts (template_id, template_name, workout_date, performed_at)
    VALUES (p_template_id, p_template_name, p_workout_date, p_performed_at)
    RETURNING id INTO v_id;
  ELSE
    UPDATE workouts SET workout_date = p_workout_date, performed_at = p_performed_at
    WHERE id = p_id RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'workout not found'; END IF;
    DELETE FROM workout_exercises WHERE workout_id = v_id;
  END IF;
  FOR v_ex IN SELECT * FROM jsonb_array_elements(COALESCE(p_exercises, '[]'::jsonb)) LOOP
    INSERT INTO workout_exercises (workout_id, exercise_id, exercise_name, position)
    VALUES (v_id, NULLIF(v_ex->>'exercise_id', '')::uuid, v_ex->>'exercise_name', (v_ex->>'position')::integer)
    RETURNING id INTO v_we;
    v_n := 0;
    FOR v_set IN SELECT * FROM jsonb_array_elements(COALESCE(v_ex->'sets', '[]'::jsonb)) LOOP
      v_n := v_n + 1;
      INSERT INTO workout_sets (workout_exercise_id, set_number, reps, weight_kg)
      VALUES (v_we, v_n, (v_set->>'reps')::integer, (v_set->>'weight_kg')::numeric);
    END LOOP;
  END LOOP;
  RETURN v_id;
END $$;
REVOKE EXECUTE ON FUNCTION public.save_workout(uuid, uuid, text, date, timestamptz, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_workout(uuid, uuid, text, date, timestamptz, jsonb) TO authenticated, service_role;