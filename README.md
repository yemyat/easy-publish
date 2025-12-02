# easy-publish

Publish files to the web instantly with a single command.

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

### 1. Create Cloudflare R2 Bucket

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com) → R2 Object Storage
2. Create a bucket (e.g., `publish`)
3. Go to bucket **Settings** → **Public Access** → **Allow Access**
4. Copy the public URL (e.g., `https://pub-xxx.r2.dev`)

### 2. Create API Token

1. In R2, click **Manage R2 API Tokens**
2. Create a token with **Object Read & Write** permissions
3. Save the Access Key ID and Secret Access Key

### 3. Configure

```bash
publish --configure
```

This opens your config file in `$EDITOR`. Fill in your credentials:

```json
{
  "accountId": "your-cloudflare-account-id",
  "accessKeyId": "your-r2-access-key",
  "secretAccessKey": "your-r2-secret",
  "bucketName": "publish",
  "publicUrl": "https://pub-xxx.r2.dev"
}
```

## Usage

```bash
publish mypage.html
publish photo.png
publish document.pdf
```

Each file gets a unique URL with a random suffix to avoid conflicts.

## License

MIT
