 "use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type ProjectRow = {
  slug: string;
  share_key: string;
  share_enabled: boolean;
  personal_photos_link: string;
  group_public_token: string | null;
};

type FolderItem = {
  name: string;
  path: string;
};

function normalizePart(value: string) {
  return String(value || "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^0-9a-zа-я]+/g, "");
}

function isGroupSection(value: string) {
  const normalized = normalizePart(value);
  return normalized === "group" || normalized === "групповыеразвороты";
}

function isPersonalSection(value: string) {
  const normalized = normalizePart(value);
  return normalized === "personal" || normalized === "личныеразвороты";
}

export default function OpenSharedPage() {
  const params = useParams();
  const router = useRouter();

  const rawParts = Array.isArray(params.parts) ? params.parts : [];
  const parts = useMemo(() => rawParts.map((item) => String(item || "")), [rawParts]);

  const [message, setMessage] = useState("Открываю ссылку...");

  useEffect(() => {
    async function openLink() {
      if (parts.length < 2) {
        setMessage("Ссылка неполная");
        return;
      }

      let shareKey = "";
      let section = "";
      let childSlug = "";

      if (isGroupSection(parts[1]) || isPersonalSection(parts[1])) {
        shareKey = parts[0];
        section = parts[1];
        childSlug = parts[2] ? normalizePart(parts[2]) : "";
      } else {
        if (parts.length === 3) {
          section = parts[1];
          shareKey = parts[2];
        } else if (parts.length >= 4) {
          section = parts[1];
          childSlug = normalizePart(parts[2]);
          shareKey = parts[3];
        }
      }

      if (!shareKey) {
        setMessage("Ссылка недействительна");
        return;
      }

      const { data, error } = await supabase
        .from("projects")
        .select("slug, share_key, share_enabled, personal_photos_link, group_public_token")
        .eq("share_key", shareKey)
        .eq("share_enabled", true)
        .maybeSingle();

      if (error || !data) {
        setMessage("Ссылка недействительна");
        return;
      }

      const project = data as ProjectRow;

      if (!section) {
        router.replace(`/project/${project.slug}`);
        return;
      }

      if (isGroupSection(section)) {
        if (!project.group_public_token) {
          setMessage("Для групповой ссылки ещё не настроен PIN-код");
          return;
        }

        router.replace(`/open/group/${project.group_public_token}`);
        return;
      }

      if (isPersonalSection(section) && !childSlug) {
        router.replace(`/project/${project.slug}/personal?shared=1`);
        return;
      }

      if (isPersonalSection(section) && childSlug) {
        const res = await fetch(
          `/api/yandex-browser?mode=list-folders&publicKey=${encodeURIComponent(
            project.personal_photos_link
          )}`,
          { cache: "no-store" }
        );

        const json = await res.json();

        if (!res.ok) {
          setMessage("Не удалось открыть папку ребёнка");
          return;
        }

        const folders: FolderItem[] = Array.isArray(json?.folders) ? json.folders : [];

        const matched = folders.find(
          (folder) => normalizePart(folder.name) === childSlug
        );

        if (!matched) {
          setMessage("Папка ребёнка не найдена");
          return;
        }

        router.replace(
          `/project/${project.slug}/personal?folder=${encodeURIComponent(
            matched.path
          )}&shared=1`
        );
        return;
      }

      setMessage("Раздел не найден");
    }

    openLink();
  }, [parts, router]);

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#000",
        color: "#fff",
        padding: "24px",
        fontFamily: "Arial, sans-serif",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "24px",
          background: "#0f0f0f",
          padding: "28px 32px",
          fontSize: "22px",
        }}
      >
        {message}
      </div>
    </main>
  );
}
