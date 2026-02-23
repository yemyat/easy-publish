# voop API

Publish files to the web instantly. No git, no frameworks, no build steps.

## Two ways to use voop

### Hosted (default)

Zero setup. Upload files to `voop.sh` and get a public URL.

```bash
voop chart.html
# https://bright-canvas-a7k2.voop.sh/chart.html
# (copied)
```

### Self-hosted

Bring your own Cloudflare R2 bucket. You own the storage, you control the URLs.

```bash
voop chart.html --self-hosted
# https://your-bucket.r2.dev/chart-a1b2c3d4.html
# (copied)
```

Run `voop --setup` to configure self-hosted mode. See the [README](../README.md) for R2 setup instructions.

---

## Authentication

Two modes for the hosted service:

| | Anonymous | Authenticated |
|---|---|---|
| Signup required | No | Yes |
| File size limit | 50 MB | 5 GB |
| Expiry | 24 hours | Permanent (or custom TTL) |
| Rate limit | 10/hour/IP | 100/hour |
| Custom domains | No | Yes |
| List/delete files | No | Yes |

### Anonymous

Omit the `Authorization` header. Files expire in 24 hours. You get a `claimUrl` to save the upload permanently by signing in.

### Authenticated

Include `Authorization: Bearer <API_KEY>` in requests. Get your API key from [voop.sh/dashboard](https://voop.sh/dashboard) after signing in.

### CLI authentication

```bash
# Anonymous (default, no setup needed)
voop file.html

# Authenticated (saves key locally)
voop --login
voop file.html

# Or pass key directly
voop file.html --key <API_KEY>
```

The CLI stores your API key at `~/.config/voop/config.json` alongside any self-hosted config.

---

## Quick start

### 1. Create a publish

```
POST /api/v1/publish
```

```json
{
  "files": [
    {
      "path": "chart.html",
      "size": 4821,
      "contentType": "text/html; charset=utf-8"
    }
  ],
  "ttlSeconds": null
}
```

`files` (required): Array of files to upload. Each needs `path`, `size`, and `contentType`.

`ttlSeconds` (optional): Auto-delete after this many seconds. Ignored for anonymous publishes (always 24h).

**Response (authenticated):**

```json
{
  "slug": "bright-canvas-a7k2",
  "siteUrl": "https://bright-canvas-a7k2.voop.sh/",
  "upload": {
    "versionId": "01J...",
    "uploads": [
      {
        "path": "chart.html",
        "method": "PUT",
        "url": "https://<presigned-url>",
        "headers": {
          "Content-Type": "text/html; charset=utf-8"
        }
      }
    ],
    "finalizeUrl": "https://voop.sh/api/v1/publish/bright-canvas-a7k2/finalize",
    "expiresInSeconds": 3600
  }
}
```

**Response (anonymous)** includes additional fields:

```json
{
  "slug": "bright-canvas-a7k2",
  "siteUrl": "https://bright-canvas-a7k2.voop.sh/",
  "anonymous": true,
  "claimToken": "abc123...",
  "claimUrl": "https://voop.sh/claim?slug=bright-canvas-a7k2&token=abc123...",
  "expiresAt": "2026-02-23T12:00:00.000Z",
  "upload": { ... }
}
```

The `claimToken` and `claimUrl` are returned only once. Save them. Share `claimUrl` with the user so they can keep the upload permanently.

### 2. Upload files

PUT each file to its presigned URL:

```bash
curl -X PUT "<presigned-url>" \
  -H "Content-Type: text/html; charset=utf-8" \
  --data-binary @chart.html
```

Uploads can run in parallel. Presigned URLs expire in 1 hour.

### 3. Finalize

```
POST /api/v1/publish/:slug/finalize
```

```json
{
  "versionId": "01J..."
}
```

Authenticated publishes require `Authorization: Bearer`. Anonymous publishes finalize without auth.

**Response:**

```json
{
  "success": true,
  "slug": "bright-canvas-a7k2",
  "siteUrl": "https://bright-canvas-a7k2.voop.sh/"
}
```

---

## Endpoints

### Create publish

```
POST /api/v1/publish
```

See [Quick start](#quick-start) above.

### Finalize

```
POST /api/v1/publish/:slug/finalize
```

Call after all files are uploaded. The publish goes live immediately.

### Claim anonymous publish

```
POST /api/v1/publish/:slug/claim
Authorization: Bearer <API_KEY>
```

```json
{
  "claimToken": "abc123..."
}
```

Transfers ownership to your account and removes the 24h expiry.

### Update a publish

```
POST /api/v1/publish/:slug
Authorization: Bearer <API_KEY>
```

Same request body as create. Returns new presigned URLs. Upload and finalize to update in place. The slug and URL stay the same.

### List publishes

```
GET /api/v1/publishes
Authorization: Bearer <API_KEY>
```

```json
{
  "publishes": [
    {
      "slug": "bright-canvas-a7k2",
      "siteUrl": "https://bright-canvas-a7k2.voop.sh/",
      "updatedAt": "2026-02-22T...",
      "expiresAt": null,
      "status": "active"
    }
  ]
}
```

### Delete

```
DELETE /api/v1/publish/:slug
Authorization: Bearer <API_KEY>
```

Hard deletes the publish and all stored files.

### Refresh upload URLs

```
POST /api/v1/publish/:slug/uploads/refresh
Authorization: Bearer <API_KEY>
```

Returns fresh presigned URLs if the originals expired mid-upload.

---

## Custom domains

Authenticated users can map their own domain to their voop publishes.

### Add a custom domain

```
POST /api/v1/domains
Authorization: Bearer <API_KEY>
```

```json
{
  "domain": "files.example.com"
}
```

**Response:**

```json
{
  "domain": "files.example.com",
  "status": "pending",
  "cname": "custom.voop.sh",
  "txtRecord": {
    "name": "_voop.files.example.com",
    "value": "voop-verify=abc123..."
  }
}
```

Then add these DNS records:

| Type | Name | Value |
|---|---|---|
| CNAME | `files.example.com` | `custom.voop.sh` |
| TXT | `_voop.files.example.com` | `voop-verify=abc123...` |

### Verify domain

```
POST /api/v1/domains/:domain/verify
Authorization: Bearer <API_KEY>
```

Checks DNS records. Once verified, your publishes are accessible at `https://files.example.com/<slug>/`.

### Assign a publish to a custom domain path

```
POST /api/v1/publish/:slug/domain
Authorization: Bearer <API_KEY>
```

```json
{
  "domain": "files.example.com",
  "path": "/"
}
```

Maps the publish to `https://files.example.com/` (or any subpath like `/reports/q1`).

### List domains

```
GET /api/v1/domains
Authorization: Bearer <API_KEY>
```

### Remove domain

```
DELETE /api/v1/domains/:domain
Authorization: Bearer <API_KEY>
```

---

## URL structure

Each publish gets a subdomain: `https://<slug>.voop.sh/`

If a publish has one file, it's served directly. If it has multiple files, paths work naturally from the root: `https://<slug>.voop.sh/assets/app.js`

### Serving rules

1. If `index.html` exists at root, serve it.
2. If exactly one file, serve it directly.
3. Direct file paths always work: `https://<slug>.voop.sh/report.pdf`

### Markdown rendering

When uploading `.md` files through the CLI, they are automatically converted to styled HTML with syntax highlighting, Mermaid diagrams, table of contents, and dark mode. Use `--raw` to upload the original markdown.

---

## Login

### Magic link

```
POST /api/v1/auth/login
```

```json
{
  "email": "user@example.com"
}
```

Sends a magic link to the email. Clicking it creates an account (if new) and redirects to the dashboard where the user can copy their API key.

### CLI login

```bash
voop --login
# Enter your email: user@example.com
# Magic link sent! Check your email.
# Waiting for confirmation...
# Logged in! API key saved.
```

---

## Limits

| | Anonymous | Authenticated |
|---|---|---|
| Max file size | 50 MB | 5 GB |
| Max files per publish | 1 | 100 |
| Expiry | 24 hours | Permanent (or custom TTL) |
| Rate limit | 10/hour/IP | 100/hour |
| Custom domains | No | Yes |
| Account needed | No | Yes |

---

## Errors

All errors return JSON:

```json
{
  "error": "file_too_large",
  "message": "File exceeds the 50MB limit for anonymous uploads. Sign in for up to 5GB."
}
```

| Code | Status | Meaning |
|---|---|---|
| `unauthorized` | 401 | Missing or invalid API key |
| `not_found` | 404 | Publish or domain not found |
| `file_too_large` | 413 | File exceeds size limit |
| `rate_limited` | 429 | Too many requests |
| `invalid_request` | 400 | Malformed request body |
