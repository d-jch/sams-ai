# translate-docs-zh-pilot

Translated `docs/claude-continuation.md` to Simplified Chinese in place.

## Files Changed

- `docs/claude-continuation.md` — full translation from English to Simplified
  Chinese

## Translation Notes

- All Markdown structure, headings, code fences, and formatting preserved
- Code blocks containing prompts, commands, paths, identifiers, env vars, and
  route paths left untranslated
- Only prose/narrative text translated to Simplified Chinese
- Section headings: "Claude Continuation Protocol" → "Claude 续行协议", "Start
  Command" → "启动命令", etc.
- Technical terms kept as-is: `tmux`, `deno`, `Fresh 2`, `SAMS`, `BLOCKED.md`,
  `SUMMARY.md`, `PLAN.md`, `CLAUDE.md`, `AGENTS.md`

## Verification

- `deno fmt docs/claude-continuation.md` — passed (already formatted)
