import crypto from "crypto";

type S3Config = {
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
};

export type PreviewManifestPhoto = {
  photoKey: string;
  name: string;
  folderPath: string;
  previewUrl: string;
};

export type PreviewManifest = {
  version: 1;
  publicKeyHash: string;
  generatedAt: string;
  photos: PreviewManifestPhoto[];
};

function trimTrailingSlash(value: string) {
  return String(value || "").replace(/\/+$/, "");
}

function encodePathSegment(value: string) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function encodeObjectKey(key: string) {
  return key
    .split("/")
    .filter(Boolean)
    .map((part) => encodePathSegment(part))
    .join("/");
}

function sha256Hex(value: string | Buffer) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function hmac(key: Buffer | string, value: string) {
  return crypto.createHmac("sha256", key).update(value, "utf8").digest();
}

function getOptionalS3Config(): S3Config | null {
  const endpoint = trimTrailingSlash(
    process.env.S3_ENDPOINT || process.env.S3_URL || "https://s3.twcstorage.ru"
  );
  const region = (process.env.S3_REGION || "ru-1").trim();
  const bucket =
    (process.env.S3_BUCKET_NAME || process.env.S3_BUCKET || "").trim();
  const accessKeyId =
    (process.env.S3_ACCESS_KEY_ID || process.env.S3_ACCESS_KEY || "").trim();
  const secretAccessKey = (process.env.S3_SECRET_ACCESS_KEY || "").trim();

  if (!bucket) {
    return null;
  }

  const publicBaseUrl = trimTrailingSlash(
    process.env.S3_PUBLIC_BASE_URL || `${endpoint}/${bucket}`
  );

  return {
    endpoint,
    region,
    bucket,
    accessKeyId,
    secretAccessKey,
    publicBaseUrl,
  };
}

function getS3Config(): S3Config {
  const config = getOptionalS3Config();
  if (!config || !config.accessKeyId || !config.secretAccessKey) {
    throw new Error("S3 credentials are missing");
  }
  return config;
}

export function hashPublicKey(publicKey: string) {
  return crypto
    .createHash("sha256")
    .update(String(publicKey || ""))
    .digest("hex")
    .slice(0, 24);
}

function getExtensionFromContentType(contentType: string) {
  const normalized = String(contentType || "").toLowerCase();
  if (normalized.includes("image/jpeg") || normalized.includes("image/jpg")) return ".jpg";
  if (normalized.includes("image/png")) return ".png";
  if (normalized.includes("image/webp")) return ".webp";
  if (normalized.includes("image/gif")) return ".gif";
  if (normalized.includes("image/bmp")) return ".bmp";
  if (normalized.includes("image/heic")) return ".heic";
  return "";
}

function getExtensionFromFileName(fileName: string) {
  const match = String(fileName || "").match(/(\.[a-z0-9]+)$/i);
  return match ? match[1].toLowerCase() : "";
}

function sanitizeFileStem(fileName: string) {
  const withoutExt = String(fileName || "preview")
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^0-9a-zа-я]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return withoutExt || "preview";
}

export function makeManifestObjectKey(publicKey: string) {
  return `links/${hashPublicKey(publicKey)}/manifest.json`;
}

function makePreviewObjectKey(params: {
  publicKey: string;
  photoKey: string;
  fileName: string;
  contentType: string;
}) {
  const publicKeyHash = hashPublicKey(params.publicKey);
  const photoHash = crypto
    .createHash("sha1")
    .update(params.photoKey)
    .digest("hex")
    .slice(0, 20);

  const extension =
    getExtensionFromContentType(params.contentType) ||
    getExtensionFromFileName(params.fileName) ||
    ".jpg";

  const stem = sanitizeFileStem(params.fileName).slice(0, 48);

  return `links/${publicKeyHash}/previews/${photoHash}-${stem}${extension}`;
}

export function getPublicObjectUrl(key: string) {
  const config = getS3Config();
  const encodedKey = encodeObjectKey(key);
  return `${config.publicBaseUrl}/${encodedKey}`;
}

function getCanonicalUri(bucket: string, key: string) {
  return `/${encodePathSegment(bucket)}/${encodeObjectKey(key)}`;
}

export function isS3PublicUrl(value: string) {
  try {
    const url = new URL(value);
    const config = getOptionalS3Config();
    if (!config) return false;

    const base = new URL(config.publicBaseUrl);
    if (url.origin === base.origin && url.pathname.startsWith(base.pathname)) {
      return true;
    }

    return false;
  } catch {
    return false;
  }
}

async function putObjectToS3(params: {
  key: string;
  body: Buffer | string;
  contentType: string;
  cacheControl?: string;
}) {
  const config = getS3Config();
  const endpointUrl = new URL(config.endpoint);

  const bodyBuffer =
    typeof params.body === "string"
      ? Buffer.from(params.body, "utf8")
      : params.body;

  const payloadHash = sha256Hex(bodyBuffer);
  const now = new Date();
  const amzDate = now
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
  const dateStamp = amzDate.slice(0, 8);
  const canonicalUri = getCanonicalUri(config.bucket, params.key);

  const canonicalHeadersMap = new Map<string, string>([
    ["host", endpointUrl.host],
    ["x-amz-acl", "public-read"],
    ["x-amz-content-sha256", payloadHash],
    ["x-amz-date", amzDate],
    ["content-type", params.contentType],
  ]);

  if (params.cacheControl) {
    canonicalHeadersMap.set("cache-control", params.cacheControl);
  }

  const sortedHeaderNames = Array.from(canonicalHeadersMap.keys()).sort();
  const canonicalHeaders = sortedHeaderNames
    .map((name) => `${name}:${canonicalHeadersMap.get(name) || ""}`)
    .join("\n");
  const signedHeaders = sortedHeaderNames.join(";");

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    "",
    `${canonicalHeaders}\n`,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const credentialScope = `${dateStamp}/${config.region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = hmac(`AWS4${config.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, config.region);
  const kService = hmac(kRegion, "s3");
  const kSigning = hmac(kService, "aws4_request");

  const signature = crypto
    .createHmac("sha256", kSigning)
    .update(stringToSign, "utf8")
    .digest("hex");

  const authorization = [
    `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${credentialScope}`,
    `SignedHeaders=${signedHeaders}`,
    `Signature=${signature}`,
  ].join(", ");

  const uploadUrl = `${config.endpoint}${canonicalUri}`;

  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      Authorization: authorization,
      "x-amz-acl": "public-read",
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      "Content-Type": params.contentType,
      ...(params.cacheControl ? { "Cache-Control": params.cacheControl } : {}),
    },
    body: new Uint8Array(bodyBuffer),
    cache: "no-store",
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => "");
    throw new Error(
      `S3 upload failed: ${response.status}${errorText ? ` - ${errorText}` : ""}`
    );
  }
}

export async function uploadPreviewToS3(params: {
  publicKey: string;
  photoKey: string;
  fileName: string;
  contentType: string;
  body: Buffer;
  cacheControl?: string;
}) {
  const key = makePreviewObjectKey(params);

  await putObjectToS3({
    key,
    body: params.body,
    contentType: params.contentType,
    cacheControl: params.cacheControl,
  });

  return getPublicObjectUrl(key);
}

export async function uploadManifestToS3(
  publicKey: string,
  manifest: PreviewManifest
) {
  const key = makeManifestObjectKey(publicKey);

  await putObjectToS3({
    key,
    body: JSON.stringify(manifest, null, 2),
    contentType: "application/json; charset=utf-8",
    cacheControl: "no-store",
  });

  return getPublicObjectUrl(key);
}

export async function readPreviewManifest(publicKey: string) {
  try {
    const config = getOptionalS3Config();
    if (!config) {
      return null;
    }

    const response = await fetch(
      `${config.publicBaseUrl}/${encodeObjectKey(makeManifestObjectKey(publicKey))}`,
      {
        cache: "no-store",
      }
    );

    if (!response.ok) {
      return null;
    }

    const json = (await response.json()) as PreviewManifest;
    if (!json || !Array.isArray(json.photos)) {
      return null;
    }

    return json;
  } catch {
    return null;
  }
}