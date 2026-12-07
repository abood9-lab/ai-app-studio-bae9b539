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
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Billing and plan limits
- `src/lib/plans.ts` is the only place plan prices, daily limits and the receiving wallet are defined; UI and server both read it. Why: one source keeps what is shown and what is enforced identical.
- Limits are enforced on the server only, through `consumeUsage` in `src/lib/billing.server.ts` (atomic `consume_usage` database function, service role only). Every new AI call or build entry point must call it before doing the work. Why: client checks can be bypassed.
- A plan is switched on only by `confirmPayment` after `checkPayment` (`src/lib/solana-verify.ts`) verifies the transfer on Solana, including the one-time reference. Never trust a client-reported payment. Why: payments are irreversible and public.
- `subscriptions`, `usage_daily` and `payments` are read-only to signed-in users (own rows) and written only with the service role.

## Multi-agent view
- While a Multi-Agent run is active, `src/components/swarm/SwarmAgentView.tsx` replaces the workbench panel and hands back to the Code tab when the run ends. Why: the user watches the team work, then sees the result.
- HUD colors are the fixed-dark `--swarm-*` tokens in `src/styles.css`. Why: the HUD stays dark in both themes.

## AI identity
- `SITE_IDENTITY` in `src/routes/api/chat.ts` is prepended to every system prompt and describes the platform, its owner and company; update it when features change. Why: the AI must answer accurately about the site.
- Switching away from Multi-Agent mode stops a running team and closes the agent view. Why: the user must never be stuck in Multi-Agent.

## Chat presentation
- Keep history organization, signed image previews, research activity and billing usage in focused chat components; why: the workspace orchestration stays separate from presentation.
- Persist attachment storage paths, never signed URLs, and decode NDJSON research events separately from response text; why: private images survive reloads and metadata never leaks into generated code.
- Display the server's daily request allowance, not invented token counts; why: usage must match enforced billing limits.

## Checkpoints
- Project versions live in `project_checkpoints` (owner-only RLS), written via `src/lib/checkpoints.functions.ts`; one is saved automatically before each AI turn and before every restore, capped by `MAX_CHECKPOINTS`. Why: any change can be undone without losing the current state.
- The phone QR (`MobilePreview`) points at the public `/project/$projectId` page. Why: the in-browser preview is not reachable from another device.

## Live preview and provider streams
- Compile browser-compatible workspace modules with the lazy browser-only WASM bundler; execute generated code only inside an opaque-origin sandboxed iframe. Why: multi-file JSX/TSX needs compilation without exposing the host session to generated code.
- Adapt external-provider SSE into the shared chat text/research event protocol and preserve workspace context for every provider. Why: tools, citations and file edits must reach the same UI regardless of the selected model.
