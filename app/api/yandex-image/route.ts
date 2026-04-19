// Этот файл нужен для показа картинок Яндекс Диска через наш сайт.
// Браузер загружает фото не напрямую с Яндекс Диска, а через этот роут.
// Это помогает, когда прямые ссылки на превью или файл не отображаются в <img>.

import { NextRequest } from "next/server";

function isAllowedUrl(value: string) {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();

    return (
      host.includes("yandex") ||
      host.includes("yadi.sk")
    );
  } catch {
    return false;
  }
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url")?.trim();

  if (!url) {
    return new Response("Не передана ссылка", { status: 400 });
  }

  if (!isAllowedUrl(url)) {
    return new Response("Недопустимый адрес", { status: 400 });
  }

  try {
    const res = await fetch(url, {
      cache: "no-store",
      redirect: "follow",
    });

    if (!res.ok) {
      return new Response(`Ошибка загрузки картинки: ${res.status}`, {
        status: res.status,
      });
    }

    const contentType = res.headers.get("content-type") || "image/jpeg";
    const arrayBuffer = await res.arrayBuffer();

    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  } catch (error) {
    console.error("Ошибка proxy-картинки:", error);
    return new Response("Не удалось загрузить картинку", { status: 500 });
  }
}