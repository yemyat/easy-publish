# AGENTS.md

## Commands
- `bun install` - Install dependencies
- `bun run build` - Compile to standalone binary (`./publish`)
- `bun run index.ts` - Run directly without compiling

## Architecture
Single-file CLI (`index.ts`) that uploads files to Cloudflare R2 via S3 API.
Config stored at `~/.config/easy-publish/config.json`.

## Code Style
- TypeScript with Bun runtime
- Use Node.js built-ins from `fs`, `path`, `crypto`, `child_process`
- Prefer sync file operations for CLI simplicity
- Interfaces for config types
- Exit with `process.exit(1)` on errors, print to stderr with `console.error`
- Keep output minimal: just the URL and `(copied)`
- No comments unless complexity requires it
