# Phase one integration status

| Area | Implementation |
| --- | --- |
| Account | Email registration and login, Argon2 hashing, revocable sessions, settings and onboarding. OAuth and SMTP require provider configuration. |
| Ingestion | Public GitHub branch snapshots and ZIP files. Background tasks run in the API process. The UI polls persisted stages. |
| Analysis | Python AST and Tree-sitter for JS, JSX, TS and TSX. Extracts definitions and basic internal static imports. Counts physical lines. Selected other extensions have structure and language counts only. |
| Explorer | React Flow and Dagre file graph, searchable folders and symbols, internal paths, selected-file cycles, source inspector and PNG export. Symbol selections navigate to lines. Graph edges remain file-level. The canvas limits rendering to 80 files around the selection. |
| Change impact | Reverse traversal estimates potential file-level dependents. The scenario selector does not simulate execution or predict breakage. |
| Comparison | Three CommerceHub fixtures with synchronized views, changes and Monaco diffs. No live branch-to-branch comparison yet. |
| Quality and assistant | Demo-only import counts, sample complexity and guided responses. No live LLM or full code-smell engine. |
| Documentation | Generated locally from real analysis results. Markdown edits stay in the current view until exported. |

## Operational limits

- Archives are read in memory and source files are never run. Limits are 12 MiB compressed, 32 MiB expanded, 3,000 entries, 750 included files and 256 KiB per file. Only UTF-8 source text is included. Hidden paths, common generated directories and some credential filenames are skipped. These filters cannot guarantee secret removal. Remove secrets before importing.
- Database records include readable source text, file names and results per run. Delete the repository to remove its stored runs. ZIP reanalysis reuses the last successful stored sources. GitHub reanalysis fetches the selected branch again.
- Imports are heuristic. Dynamic imports, aliases, runtime dispatch, framework routes, path configuration and cross-language relationships can be missed. Unresolved references may include standard library and external packages.
- Use locally for development. The background queue is in-process and interrupted work may require a retry. Before public hosting, add worker isolation, request and resource limits, abuse controls, monitoring and a retention policy. GitHub public API rate limits apply.
- The first production build loads a large graph and interface bundle. Monaco loads separately on demand.
