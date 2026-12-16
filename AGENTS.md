<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Data access: screens read through the query options in `src/lib/data.ts` (browser client + RLS), preloaded once by the `_authenticated` layout loader; writes go through `useAction` in `src/hooks/use-app-data.ts`. Why: one cached dataset keeps every chart and indicator in sync after an edit.
- All training maths lives in pure functions in `src/lib/calc.ts` (tested in `src/test/calc.test.ts`); derived views in `src/lib/derive.ts`. Why: the rules are user requirements and must stay testable.
- Saving a workout (new or edit) goes through the `save_workout` database function. Why: workout, exercises and sets must be written atomically.
- Calendar dates are local `yyyy-MM-dd` strings from `src/lib/format.ts`; never derive a day from a UTC timestamp. Why: workouts logged late at night must stay on the local day.
- The in-progress workout draft is kept in localStorage (`src/lib/draft.ts`) and only reaches the database on finish. Why: protects against accidental navigation at the gym.
- Colors come only from tokens in `src/styles.css` (dark-only theme); charts use `TrendChart`/`Sparkline`. Why: every chart must be the brand green.
- Route files use folders under `src/routes/_authenticated/`; filter/tab state lives in search params built with `clean()` from `src/lib/head.ts`.
- The weekly workout goal has no standalone "current" column: `weekly_goals` stores the goal from the Monday it was set, and `goalForWeek` in `src/lib/calc.ts` resolves any week from it. Why: changing the goal must never rewrite past weeks.
