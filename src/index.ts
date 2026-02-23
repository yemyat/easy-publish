#!/usr/bin/env node
import { S3Client, PutObjectCommand, HeadBucketCommand } from "@aws-sdk/client-s3";
import { lookup } from "mime-types";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "fs";
import { basename, extname } from "path";
import { randomBytes } from "crypto";
import { spawnSync } from "child_process";
import * as p from "@clack/prompts";
import { marked } from "marked";
import { createHtmlTemplate } from "./template.js";

const CONFIG_PATH = `${process.env.HOME}/.config/voop/config.json`;

interface Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

function loadConfig(): Config | null {
  if (!existsSync(CONFIG_PATH)) {
    return null;
  }
  try {
    return JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
  } catch {
    return null;
  }
}

function isConfigValid(config: Config | null): config is Config {
  if (!config) return false;
  return !!(
    config.accountId &&
    config.accessKeyId &&
    config.secretAccessKey &&
    config.bucketName &&
    config.publicUrl
  );
}

function saveConfig(config: Config) {
  const dir = CONFIG_PATH.replace("/config.json", "");
  mkdirSync(dir, { recursive: true });
  writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
}

function createS3Client(config: Config): S3Client {
  return new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });
}

async function testConnection(config: Config): Promise<boolean> {
  const spinner = p.spinner();
  spinner.start("Testing connection to R2...");

  try {
    const client = createS3Client(config);
    await client.send(new HeadBucketCommand({ Bucket: config.bucketName }));
    spinner.stop("Connection successful!");
    return true;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    spinner.stop(`Connection failed: ${message}`);
    return false;
  }
}

async function setup(existingConfig?: Config | null): Promise<Config | null> {
  p.intro("voop Setup");

  p.note(
    `Before continuing, you'll need:\n` +
    `1. A Cloudflare account with R2 enabled\n` +
    `2. An R2 bucket with public access enabled\n` +
    `3. An R2 API token (create at R2 → Manage R2 API Tokens)\n\n` +
    `Dashboard: https://dash.cloudflare.com → R2 Object Storage`,
    "Prerequisites"
  );

  const result = await p.group(
    {
      accountId: () =>
        p.text({
          message: "Cloudflare Account ID",
          placeholder: "e.g., 1a2b3c4d5e6f7g8h9i0j",
          initialValue: existingConfig?.accountId || "",
          validate: (v) => (!v ? "Account ID is required" : undefined),
        }),
      accessKeyId: () =>
        p.text({
          message: "R2 Access Key ID",
          placeholder: "e.g., abc123def456...",
          initialValue: existingConfig?.accessKeyId || "",
          validate: (v) => (!v ? "Access Key ID is required" : undefined),
        }),
      secretAccessKey: () =>
        p.password({
          message: "R2 Secret Access Key",
          validate: (v) => (!v && !existingConfig?.secretAccessKey ? "Secret Access Key is required" : undefined),
        }),
      bucketName: () =>
        p.text({
          message: "R2 Bucket Name",
          placeholder: "e.g., my-public-files",
          initialValue: existingConfig?.bucketName || "",
          validate: (v) => (!v ? "Bucket name is required" : undefined),
        }),
      publicUrl: () =>
        p.text({
          message: "Public URL (your bucket's public domain)",
          placeholder: "e.g., https://pub-xxx.r2.dev",
          initialValue: existingConfig?.publicUrl || "",
          validate: (v) => {
            if (!v) return "Public URL is required";
            if (!v.startsWith("http")) return "URL must start with http:// or https://";
            return undefined;
          },
        }),
    },
    {
      onCancel: () => {
        p.cancel("Setup cancelled.");
        return process.exit(0);
      },
    }
  );

  const config: Config = {
    accountId: result.accountId,
    accessKeyId: result.accessKeyId,
    secretAccessKey: result.secretAccessKey || existingConfig?.secretAccessKey || "",
    bucketName: result.bucketName,
    publicUrl: result.publicUrl,
  };

  saveConfig(config);

  console.log("");
  const success = await testConnection(config);
  
  if (!success) {
    p.log.warning("Setup saved but connection test failed. Run 'voop --setup' to reconfigure.");
  }

  p.outro(`Config saved to ${CONFIG_PATH}`);
  return config;
}

function copyToClipboard(text: string): void {
  const platform = process.platform;
  const cmd = platform === "darwin" ? "pbcopy"
    : platform === "win32" ? "clip"
    : "xclip";
  const args = cmd === "xclip" ? ["-selection", "clipboard"] : [];

  try {
    const result = spawnSync(cmd, args, { input: text, stdio: ["pipe", "ignore", "ignore"] });
    if (result.error) return;
    console.log(`(copied)`);
  } catch {}
}

function convertMarkdownToHtml(markdown: string, title: string): string {
  marked.setOptions({
    gfm: true,
    breaks: false,
  });

  const renderer = new marked.Renderer();
  
  renderer.code = ({ text, lang }) => {
    if (lang === "mermaid") {
      return `<pre class="mermaid">${text}</pre>`;
    }
    const langClass = lang ? ` class="language-${lang}"` : "";
    const escaped = text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return `<pre><code${langClass}>${escaped}</code></pre>`;
  };

  const content = marked.parse(markdown, { renderer }) as string;
  return createHtmlTemplate(title, content);
}

async function publish(filePath: string, raw: boolean = false) {
  let config = loadConfig();
  
  if (!isConfigValid(config)) {
    console.log("No configuration found. Let's set things up first.\n");
    config = await setup(config);
    if (!config) {
      process.exit(1);
    }
    console.log("\nProceeding to upload...\n");
  }

  if (!existsSync(filePath)) {
    console.error(`File not found: ${filePath}`);
    process.exit(1);
  }

  const client = createS3Client(config);

  const ext = extname(filePath).toLowerCase();
  const baseName = basename(filePath, extname(filePath));
  const shortId = randomBytes(4).toString("hex");
  
  const isMarkdown = ext === ".md" || ext === ".markdown";
  const shouldConvert = isMarkdown && !raw;

  let fileContent: Buffer | string;
  let key: string;
  let contentType: string;

  if (shouldConvert) {
    const markdown = readFileSync(filePath, "utf-8");
    fileContent = convertMarkdownToHtml(markdown, baseName);
    key = `${baseName}-${shortId}.html`;
    contentType = "text/html; charset=utf-8";
  } else {
    fileContent = readFileSync(filePath);
    key = `${baseName}-${shortId}${ext}`;
    contentType = lookup(filePath) || "application/octet-stream";
  }

  await client.send(
    new PutObjectCommand({
      Bucket: config.bucketName,
      Key: key,
      Body: fileContent,
      ContentType: contentType,
    })
  );

  const publicUrl = config.publicUrl.replace(/\/$/, "");
  const url = `${publicUrl}/${key}`;
  
  console.log(url);
  copyToClipboard(url);
}

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h" || args[0] === "help") {
  console.log(`
voop - Upload files to the web instantly

USAGE
  voop <file>           Upload a file and get a public URL
  voop <file> --raw     Upload markdown without HTML conversion
  voop --setup          Configure or reconfigure credentials
  voop --test           Test connection to R2
  voop --help           Show this help

MARKDOWN
  Markdown files (.md) are automatically converted to beautifully
  rendered HTML pages with syntax highlighting and Mermaid support.
  Use --raw to upload the original markdown file instead.

EXAMPLES
  voop screenshot.png
  voop README.md              Uploads as styled HTML
  voop README.md --raw        Uploads as raw markdown
  voop document.pdf

SETUP
  On first run, you'll be guided through an interactive setup.
  Your credentials are stored at: ~/.config/voop/config.json

  To reconfigure at any time, run: voop --setup

REQUIREMENTS
  - Cloudflare account with R2 Object Storage
  - R2 bucket with public access enabled
  - R2 API token (Access Key ID + Secret Access Key)

  Create these at: https://dash.cloudflare.com → R2 Object Storage
`);
  process.exit(0);
}

if (args[0] === "--setup" || args[0] === "setup") {
  const existingConfig = loadConfig();
  await setup(existingConfig);
} else if (args[0] === "--test" || args[0] === "test") {
  const config = loadConfig();
  if (!isConfigValid(config)) {
    console.error("Not configured. Run: voop --setup");
    process.exit(1);
  }
  const success = await testConnection(config);
  process.exit(success ? 0 : 1);
} else {
  const raw = args.includes("--raw");
  const filePath = args.find(arg => !arg.startsWith("--")) || args[0];
  await publish(filePath, raw);
}
