# ClipStudio V2 Always-On Rules
- Master blueprint: docs/CLIPSTUDIO_V2_BLUEPRINT.md (read before modifying architecture).
- Build prompts: docs/ANTIGRAVITY_8_PHASE_PROMPTS.md (execute strictly one phase per conversation).
- Never read, modify, or index temp/ or .env files.
- Keep files modular (no file > ~400 lines), validate all routes with Zod, protect all /api/* routes with auth middleware, and preserve 100% parity with all 61 V1 features.
- Run npm run lint (tsc --noEmit) and npm run build at the end of every phase.

- Keep Vite 7 (^7.3.8) and @vitejs/plugin-react (^5.2.0) locked (do not upgrade to Vite 8 on Windows).
- Use Zod v4 syntax (z.string().min(1) instead of .nonempty()).
- Auto-Growing Registry Rule: Phases 10C, 10D, 10E, and 9C MUST register every new feature into src/shared/registry/ so the Living Pitch Deck (/pitch) and Visual Interactive Training Center grow automatically with every commit.
