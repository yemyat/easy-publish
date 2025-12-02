#!/usr/bin/env bun
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { lookup } from "mime-types";
import { existsSync, readFileSync, mkdirSync, writeFileSync } from "fs";
import { basename, extname } from "path";
import { randomBytes } from "crypto";
import { spawnSync } from "child_process";

const CONFIG_PATH = `${process.env.HOME}/.config/easy-publish/config.json`;

interface Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  publicUrl: string;
}

const DEFAULT_CONFIG: Config = {
  accountId: "YOUR_CLOUDFLARE_ACCOUNT_ID",
  accessKeyId: "YOUR_R2_ACCESS_KEY_ID",
  secretAccessKey: "YOUR_R2_SECRET_ACCESS_KEY",
  bucketName: "YOUR_BUCKET_NAME",
  publicUrl: "https://pub-xxx.r2.dev",
};

function loadConfig(): Config | null {
  if (!existsSync(CONFIG_PATH)) {
    return null;
  }
  return JSON.parse(readFileSync(CONFIG_PATH, "utf-8"));
}

function ensureConfigExists() {
  const dir = CONFIG_PATH.replace("/config.json", "");
  mkdirSync(dir, { recursive: true });
  if (!existsSync(CONFIG_PATH)) {
    writeFileSync(CONFIG_PATH, JSON.stringify(DEFAULT_CONFIG, null, 2));
  }
}

async function configure() {
  ensureConfigExists();
  
  const editorEnv = process.env.EDITOR || process.env.VISUAL || "vim";
  const [editor, ...editorArgs] = editorEnv.split(/\s+/);
  
  console.log(`Opening config in ${editorEnv}...`);
  console.log(`\nSetup instructions:`);
  console.log(`1. Go to https://dash.cloudflare.com → R2 Object Storage`);
  console.log(`2. Create a bucket and enable public access`);
  console.log(`3. Create an API token in R2 → Manage R2 API Tokens\n`);
  
  spawnSync(editor, [...editorArgs, CONFIG_PATH], { stdio: "inherit" });
  
  console.log(`Config saved to ${CONFIG_PATH}`);
}

async function publish(filePath: string) {
  const config = loadConfig();
  if (!config) {
    console.error("❌ Not configured. Run: publish --configure");
    process.exit(1);
  }

  if (!existsSync(filePath)) {
    console.error(`❌ File not found: ${filePath}`);
    process.exit(1);
  }

  const client = new S3Client({
    region: "auto",
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  const fileContent = readFileSync(filePath);
  const ext = extname(filePath);
  const baseName = basename(filePath, ext);
  const shortId = randomBytes(4).toString("hex");
  const key = `${baseName}-${shortId}${ext}`;
  const contentType = lookup(filePath) || "application/octet-stream";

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
  
  try {
    const proc = Bun.spawn(["pbcopy"], { stdin: "pipe" });
    proc.stdin.write(url);
    proc.stdin.end();
    console.log(`(copied)`);
  } catch {}
}

const args = process.argv.slice(2);

if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
  console.log(`
📤 Easy Publish - Publish files to the web instantly

Usage:
  publish <file>        Upload a file and get a public URL
  publish --configure   Set up your Cloudflare R2 credentials
  publish --help        Show this help

Examples:
  publish index.html
  publish photo.png
  publish document.pdf
`);
  process.exit(0);
}

if (args[0] === "--configure") {
  await configure();
} else {
  await publish(args[0]);
}
