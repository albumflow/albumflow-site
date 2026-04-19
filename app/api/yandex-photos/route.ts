// Этот файл отвечает за получение списка фото из публичной ссылки Яндекс Диска.
// Здесь для карточек галереи берётся более лёгкое превью,
// а для увеличенного просмотра сохраняется отдельная ссылка fullSrc.

import { NextRequest, NextResponse } from "next/server";

type YandexDiskItem = {
  name?: string;
  type?: string;
  mime_type?: string;
  media_type?: string;
  preview?: string;
  file?: string;
};

type YandexDiskResponse = {
  _embedded?: {
    items?: YandexDiskItem[];
    total?: number;
    offset?: number;
    limit?: number;
  };
};

type GalleryPhoto = {
  name: string;
  src: string;
  fullSrc: string;
};

const API_URL = "https://cloud-api.yandex.net/v1/disk/public/resources";

function isImage(item: YandexDiskItem) {
  return item.media_type === "image" || item.mime_type?.startsWith("image/");
}

export async function GET(request: NextRequest) {
  const publicKey = request.nextUrl.searchParams.get("publicKey")?.trim();

  if (!publicKey) {
    return NextResponse.json({ photos: [], error: "Не передана ссылка" }, { status: 400 });
  }

  try {
    const photos: GalleryPhoto[] = [];
    let offset = 0;
    const limit = 200;

    while (true) {
      const url = new URL(API_URL);
      url.searchParams.set("public_key", publicKey);
      url.searchParams.set("limit", String(limit));
      url.searchParams.set("offset", String(offset));
      url.searchParams.set("preview_size", "M");

      const res = await fetch(url.toString(), {
        cache: "no-store",
      });

      if (!res.ok) {
        return NextResponse.json(
          { photos: [], error: `Ошибка Яндекс Диска: ${res.status}` },
          { status: 200 }
        );
      }

      const data: YandexDiskResponse = await res.json();
      const items = data._embedded?.items ?? [];

      for (const item of items) {
        if (!isImage(item)) continue;

        const previewSrc = item.preview || item.file;
        const fullSrc = item.file || item.preview;

        if (!previewSrc && !fullSrc) continue;

        photos.push({
          name: item.name || "Фото",
          src: previewSrc || fullSrc || "",
          fullSrc: fullSrc || previewSrc || "",
        });
      }

      offset += items.length;
      const total = data._embedded?.total ?? 0;

      if (!items.length || offset >= total) {
        break;
      }
    }

    return NextResponse.json({ photos });
  } catch (error) {
    console.error("Ошибка загрузки фото Яндекс Диска:", error);
    return NextResponse.json(
      { photos: [], error: "Не удалось загрузить фото" },
      { status: 500 }
    );
  }
}