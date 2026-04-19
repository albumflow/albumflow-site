// Этот файл нужен для обхода публичных папок Яндекс Диска.
// Он умеет:
// - собирать фото рекурсивно из папки и подпапок
// - отдавать только список папок верхнего уровня без обхода их содержимого
// Это нужно, чтобы личные развороты не тормозили уже на входе в папку класса.

import { NextRequest, NextResponse } from "next/server";

type YandexDiskItem = {
  name?: string;
  type?: string;
  mime_type?: string;
  media_type?: string;
  preview?: string;
  file?: string;
};

type GalleryPhoto = {
  name: string;
  src: string;
  fullSrc: string;
  photoKey: string;
  folderPath: string;
};

type FolderItem = {
  name: string;
  path: string;
};

const API_URL = "https://cloud-api.yandex.net/v1/disk/public/resources";

function isImage(item: YandexDiskItem) {
  return item.media_type === "image" || item.mime_type?.startsWith("image/");
}

function isFolder(item: YandexDiskItem) {
  return item.type === "dir";
}

function makePath(folderPath: string) {
  if (!folderPath) return "";
  return folderPath.startsWith("/") ? folderPath : `/${folderPath}`;
}

function joinPath(base: string, name: string) {
  return base ? `${base}/${name}` : name;
}

function makePhotoKey(folderPath: string, fileName: string) {
  return joinPath(folderPath, fileName).replace(/^\/+/, "");
}

async function fetchFolderItems(publicKey: string, folderPath = ""): Promise<YandexDiskItem[]> {
  const allItems: YandexDiskItem[] = [];
  let offset = 0;
  const limit = 200;

  while (true) {
    const url = new URL(API_URL);
    url.searchParams.set("public_key", publicKey);
    url.searchParams.set("limit", String(limit));
    url.searchParams.set("offset", String(offset));
    url.searchParams.set("preview_size", "M");

    if (folderPath) {
      url.searchParams.set("path", makePath(folderPath));
    }

    const res = await fetch(url.toString(), {
      cache: "no-store",
    });

    if (!res.ok) {
      throw new Error(`Ошибка Яндекс Диска: ${res.status}`);
    }

    const data = await res.json();
    const items: YandexDiskItem[] = data?._embedded?.items ?? [];

    allItems.push(...items);
    offset += items.length;

    const total = data?._embedded?.total ?? 0;
    if (!items.length || offset >= total) break;
  }

  return allItems;
}

async function collectPhotos(publicKey: string, folderPath = "", depth = 0): Promise<GalleryPhoto[]> {
  if (depth > 6) return [];

  const items = await fetchFolderItems(publicKey, folderPath);
  const photos: GalleryPhoto[] = [];
  const folders = items.filter(isFolder);

  for (const item of items) {
    if (!isImage(item)) continue;

    const previewSrc = item.preview || item.file;
    const fullSrc = item.file || item.preview;

    if (!previewSrc && !fullSrc) continue;

    const fileName = item.name || "Фото";

    photos.push({
      name: fileName,
      src: previewSrc || fullSrc || "",
      fullSrc: fullSrc || previewSrc || "",
      photoKey: makePhotoKey(folderPath, fileName),
      folderPath,
    });
  }

  for (const folder of folders) {
    if (!folder.name) continue;
    const nested = await collectPhotos(publicKey, joinPath(folderPath, folder.name), depth + 1);
    photos.push(...nested);
  }

  return photos.sort((a, b) => a.photoKey.localeCompare(b.photoKey, "ru"));
}

async function listTopFolders(publicKey: string, folderPath = ""): Promise<FolderItem[]> {
  const items = await fetchFolderItems(publicKey, folderPath);

  return items
    .filter(isFolder)
    .map((item) => ({
      name: item.name || "Папка",
      path: joinPath(folderPath, item.name || "Папка"),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

export async function GET(request: NextRequest) {
  const publicKey = request.nextUrl.searchParams.get("publicKey")?.trim() || "";
  const mode = request.nextUrl.searchParams.get("mode")?.trim() || "collect-photos";
  const folderPath = request.nextUrl.searchParams.get("folderPath")?.trim() || "";

  if (!publicKey) {
    return NextResponse.json(
      { error: "Не передана ссылка", photos: [], folders: [] },
      { status: 400 }
    );
  }

  try {
    if (mode === "list-folders") {
      const folders = await listTopFolders(publicKey, folderPath);
      return NextResponse.json({ folders });
    }

    const photos = await collectPhotos(publicKey, folderPath);
    return NextResponse.json({ photos });
  } catch (error) {
    console.error("Ошибка обхода Яндекс Диска:", error);
    return NextResponse.json(
      { error: "Не удалось прочитать папку Яндекс Диска", photos: [], folders: [] },
      { status: 500 }
    );
  }
}