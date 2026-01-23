# easy-publish

Publish files to the web instantly with a single command.

![Demo](demo.gif)

## Why?

I use coding agents to create interactive HTML pages instead of static markdown docs. When you can just say "make me a visualization of this data" and get a working HTML page, you need a fast way to share it. This tool lets me go from local file to public URL in one command.

## Alternatives

| Tool | Pros | Cons |
|------|------|------|
| [Surge.sh](https://surge.sh) | Free, easy, custom domains | Don't own infra, account required |
| [Vercel CLI](https://vercel.com) | Great DX, preview URLs | Opinionated, expects frameworks |
| [Netlify CLI](https://netlify.com) | Feature-rich | Overkill for single files |
| [Cloudflare Pages](https://pages.cloudflare.com) | Fast CDN | Requires git/project setup |
| GitHub Pages | Free | Requires repo + git push |

**Why easy-publish?**
- You own the infrastructure (your R2 bucket, your rules)
- No account signup/login each time
- No git workflow or project structure required
- Files stay up forever (no expiring preview URLs)
- Single file → single URL, nothing else

```bash
publish index.html
# https://your-bucket.r2.dev/index-a1b2c3d4.html
# (copied)
```

Uses Cloudflare R2 for storage with free egress and global CDN.

## Install

Requires [Bun](https://bun.sh).

```bash
git clone https://github.com/yemyat/easy-publish.git
cd easy-publish
bun install
bun run build
sudo mv publish /usr/local/bin/
```

## Setup

On first run, you'll be guided through an interactive setup wizard:

```bash
publish myfile.html
# No configuration found. Let's set things up first.
# → Prompts for credentials...
# → Tests connection...
# → Proceeds to upload
```

Before running, you'll need:

1. **Create R2 Bucket**: [Cloudflare Dashboard](https://dash.cloudflare.com) → R2 → Create bucket → Enable public access
2. **Create API Token**: R2 → Manage R2 API Tokens → Create with Object Read & Write permissions

The wizard will ask for:
- Cloudflare Account ID
- R2 Access Key ID
- R2 Secret Access Key
- Bucket name
- Public URL (e.g., `https://pub-xxx.r2.dev`)

Config is stored at `~/.config/easy-publish/config.json`.

## Usage

```bash
publish mypage.html      # Upload a file
publish --setup          # Reconfigure credentials
publish --test           # Test R2 connection
publish --help           # Show help
```

Each file gets a unique URL with a random suffix to avoid conflicts.

## License

MIT
