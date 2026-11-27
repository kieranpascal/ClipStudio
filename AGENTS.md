# ClipStudio V2 Always-On Rules
- Master blueprint: docs/CLIPSTUDIO_V2_BLUEPRINT.md (read before modifying architecture).
- Build prompts: docs/ANTIGRAVITY_8_PHASE_PROMPTS.md (execute strictly one phase per conversation).
- Never read, modify, or index temp/ or .env files.
- Keep files modular (no file > ~400 lines), validate all routes with Zod, protect all /api/* routes with auth middleware, and preserve 100% parity with all 61 V1 features.
- Run npm run lint (tsc --noEmit) and npm run build at the end of every phase.
