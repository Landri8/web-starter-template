# Working in Web Starter V2

- Start with the affected source, tests and contract. See [architecture](docs/architecture/README.md) when changing boundaries.
- Keep frontend business code in `frontend/src/features/` and backend business code in `backend/src/modules/`. Compose in each `src/app/`. Keep reusable code in frontend `shared/` or backend `core/` and database infrastructure in backend `db/`.
- Share wire definitions through `packages/contracts/`. Use its exports and avoid cross-application imports.
- Obtain human approval before adding workspaces, applications or architectural boundaries.
- Use the pinned pnpm version. Never commit private environment files or generated output.
- Run `pnpm check:target frontend`, `backend` or `contracts` as appropriate. Run `pnpm verify` for shared contracts, tooling or changes spanning workspaces.
- Update only the documentation whose meaning changed.
