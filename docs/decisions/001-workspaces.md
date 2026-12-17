# 001 — Modular monolith and workspace ownership

Accepted in Phase 0.

The UI and API require independent releases while sharing a stable wire format. Use two application workspaces and one explicitly listed contracts library. Keep backend business operations together in one Express process with PostgreSQL transactions. Compose applications in their respective `src/app/` directories.

This keeps deployments simple and allows cross-module transactions. A single backend release couples the rollout of modules, so ownership and dependency direction must remain explicit. Revisit this decision only when an independent scaling, isolation or delivery requirement justifies another boundary.
