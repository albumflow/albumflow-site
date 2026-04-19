"use client";

// Этот файл отвечает за страницу конкретного проекта.
// Здесь показываются макеты, галерея фото, переключатель избранного,
// увеличение фото по клику, листание фото и сохранение избранного в Supabase.
// Информация о классе сверху убрана, чтобы блок макетов был шире.

import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type ProjectItem = {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  project_number: number;
  school_name: string;
  class_name: string;
  album_type: string;
  spreads: number;
  photo_link: string;
  favorite_photos: string[];
  created_at: string;
  updated_at: string;
};

type GalleryPhoto = {
  name: string;
  src: string;
  fullSrc: string;
};

function normalizeFavoritePhotos(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

export default function GalleryProjectPage() {
  const params = useParams();
  const router = useRouter();
  const slug = String(params.slug || "");

  const [loading, setLoading] = useState(true);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [savingFavorites, setSavingFavorites] = useState(false);
  const [project, setProject] = useState<ProjectItem | null>(null);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [photosError, setPhotosError] = useState("");

  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  const skipFirstFavoritesSaveRef = useRef(true);

  function buildImageUrl(src: string) {
    return `/api/yandex-image?url=${encodeURIComponent(src)}`;
  }

  function isFavorite(photo: GalleryPhoto) {
    return favoriteIds.includes(photo.fullSrc || photo.src);
  }

  function toggleFavorite(photo: GalleryPhoto) {
    const id = photo.fullSrc || photo.src;

    setFavoriteIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function loadPhotos(publicKey: string) {
    if (!publicKey) {
      setPhotos([]);
      setPhotosError("У проекта нет ссылки на фото");
      return;
    }

    setLoadingPhotos(true);
    setPhotosError("");

    try {
      const res = await fetch(`/api/yandex-photos?publicKey=${encodeURIComponent(publicKey)}`, {
        cache: "no-store",
      });

      const json = await res.json();

      if (!res.ok) {
        setPhotos([]);
        setPhotosError(json?.error || "Не удалось загрузить фото");
        setLoadingPhotos(false);
        return;
      }

      setPhotos(
        Array.isArray(json?.photos)
          ? json.photos.filter(
              (item: GalleryPhoto) => item?.src && (item?.fullSrc || item?.src)
            )
          : []
      );

      setPhotosError(json?.error || "");
    } catch (error) {
      console.error("Ошибка загрузки галереи:", error);
      setPhotos([]);
      setPhotosError("Не удалось загрузить фото");
    }

    setLoadingPhotos(false);
  }

  useEffect(() => {
    async function loadProject() {
      const { data: authData } = await supabase.auth.getUser();

      if (!authData.user) {
        router.push("/");
        return;
      }

      const { data, error } = await supabase
        .from("projects")
        .select(
          "id, user_id, title, slug, project_number, school_name, class_name, album_type, spreads, photo_link, favorite_photos, created_at, updated_at"
        )
        .eq("slug", slug)
        .single();

      if (error) {
        console.error("Ошибка проекта:", error);
        setLoading(false);
        return;
      }

      const normalizedFavorites = normalizeFavoritePhotos(data?.favorite_photos);

      setProject({
        ...data,
        favorite_photos: normalizedFavorites,
      });

      skipFirstFavoritesSaveRef.current = true;
      setFavoriteIds(normalizedFavorites);
      setLoading(false);

      if (data?.photo_link) {
        await loadPhotos(data.photo_link);
      } else {
        setPhotos([]);
        setPhotosError("У проекта нет ссылки на фото");
      }
    }

    loadProject();
  }, [slug, router]);

  useEffect(() => {
    if (!project?.id) return;

    if (skipFirstFavoritesSaveRef.current) {
      skipFirstFavoritesSaveRef.current = false;
      return;
    }

    const timer = setTimeout(async () => {
      setSavingFavorites(true);

      const { error } = await supabase
        .from("projects")
        .update({
          favorite_photos: favoriteIds,
        })
        .eq("id", project.id);

      if (error) {
        console.error("Ошибка сохранения избранного:", error);
      }

      setSavingFavorites(false);
    }, 350);

    return () => clearTimeout(timer);
  }, [favoriteIds, project?.id]);

  const filteredPhotos = useMemo(() => {
    if (!showFavoritesOnly) return photos;

    return photos.filter((photo) => favoriteIds.includes(photo.fullSrc || photo.src));
  }, [photos, showFavoritesOnly, favoriteIds]);

  useEffect(() => {
    if (selectedIndex === null) return;

    if (filteredPhotos.length === 0) {
      setSelectedIndex(null);
      return;
    }

    if (selectedIndex > filteredPhotos.length - 1) {
      setSelectedIndex(filteredPhotos.length - 1);
    }
  }, [filteredPhotos, selectedIndex]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (selectedIndex === null) return;

      if (event.key === "Escape") {
        setSelectedIndex(null);
      }

      if (event.key === "ArrowRight") {
        setSelectedIndex((prev) => {
          if (prev === null) return prev;
          return prev >= filteredPhotos.length - 1 ? 0 : prev + 1;
        });
      }

      if (event.key === "ArrowLeft") {
        setSelectedIndex((prev) => {
          if (prev === null) return prev;
          return prev <= 0 ? filteredPhotos.length - 1 : prev - 1;
        });
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedIndex, filteredPhotos.length]);

  function openPhoto(index: number) {
    setSelectedIndex(index);
  }

  function closePhotoViewer() {
    setSelectedIndex(null);
  }

  function goNextPhoto() {
    setSelectedIndex((prev) => {
      if (prev === null) return prev;
      return prev >= filteredPhotos.length - 1 ? 0 : prev + 1;
    });
  }

  function goPrevPhoto() {
    setSelectedIndex((prev) => {
      if (prev === null) return prev;
      return prev <= 0 ? filteredPhotos.length - 1 : prev - 1;
    });
  }

  const selectedPhoto =
    selectedIndex !== null && filteredPhotos[selectedIndex]
      ? filteredPhotos[selectedIndex]
      : null;

  if (loading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#000",
          color: "#fff",
          padding: "24px",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <h1 style={{ marginTop: 0, fontSize: "48px" }}>Загрузка...</h1>
      </main>
    );
  }

  if (!project) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#000",
          color: "#fff",
          padding: "24px",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <button onClick={() => router.back()} style={backButtonStyle}>
          ← Назад
        </button>

        <h1 style={{ marginTop: 0, fontSize: "48px" }}>Проект не найден</h1>
      </main>
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#000",
        color: "#fff",
        padding: "24px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <button onClick={() => router.back()} style={backButtonStyle}>
        ← Назад
      </button>

      <div
        style={{
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "24px",
          background: "#0f0f0f",
          padding: "16px",
          marginBottom: "18px",
        }}
      >
        <div style={{ fontSize: "28px", fontWeight: "bold", marginBottom: "14px" }}>
          Макеты
        </div>

        <div
          style={{
            height: "260px",
            borderRadius: "20px",
            border: "1px dashed rgba(255,255,255,0.18)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "rgba(255,255,255,0.45)",
            fontSize: "18px",
          }}
        >
          Здесь позже будут макеты
        </div>
      </div>

      <div
        style={{
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: "24px",
          background: "#0f0f0f",
          padding: "16px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: "16px",
            alignItems: "center",
            marginBottom: "18px",
            flexWrap: "wrap",
          }}
        >
          <div style={{ fontSize: "28px", fontWeight: "bold" }}>Фото</div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                fontSize: "14px",
                color: "rgba(255,255,255,0.65)",
              }}
            >
              {loadingPhotos
                ? "Загрузка фото..."
                : `Показано: ${filteredPhotos.length}${showFavoritesOnly ? ` из ${photos.length}` : ""}`}
            </div>

            {savingFavorites && (
              <div
                style={{
                  fontSize: "13px",
                  color: "rgba(255,255,255,0.45)",
                }}
              >
                Сохраняю...
              </div>
            )}

            <button
              onClick={() => setShowFavoritesOnly((prev) => !prev)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "10px",
                border: "none",
                background: "transparent",
                color: "#fff",
                cursor: "pointer",
                padding: 0,
              }}
              title="Показать только избранные фото"
            >
              <span
                style={{
                  fontSize: "14px",
                  color: "rgba(255,255,255,0.82)",
                }}
              >
                Избранное
              </span>

              <span
                style={{
                  width: "50px",
                  height: "28px",
                  borderRadius: "999px",
                  background: showFavoritesOnly ? "#ffffff" : "rgba(255,255,255,0.18)",
                  position: "relative",
                  transition: "0.2s",
                  display: "inline-block",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    top: "3px",
                    left: showFavoritesOnly ? "25px" : "3px",
                    width: "22px",
                    height: "22px",
                    borderRadius: "999px",
                    background: showFavoritesOnly ? "#000" : "#fff",
                    transition: "0.2s",
                    display: "block",
                  }}
                />
              </span>
            </button>
          </div>
        </div>

        {photosError && (
          <div
            style={{
              marginBottom: "16px",
              color: "#ffb3b3",
              fontSize: "15px",
            }}
          >
            {photosError}
          </div>
        )}

        {loadingPhotos ? (
          <div style={emptyBlockStyle}>Загружаю фото...</div>
        ) : filteredPhotos.length === 0 ? (
          <div style={emptyBlockStyle}>
            {showFavoritesOnly ? "В избранном пока пусто" : "Фото пока не найдены"}
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
              gap: "16px",
            }}
          >
            {filteredPhotos.map((photo, index) => (
              <div
                key={`${photo.fullSrc || photo.src}-${index}`}
                style={{
                  borderRadius: "18px",
                  overflow: "hidden",
                  border: "1px solid rgba(255,255,255,0.08)",
                  background: "#151515",
                  position: "relative",
                  cursor: "pointer",
                }}
                onClick={() => openPhoto(index)}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(photo);
                  }}
                  title={isFavorite(photo) ? "Убрать из избранного" : "Добавить в избранное"}
                  style={{
                    position: "absolute",
                    top: "10px",
                    right: "10px",
                    zIndex: 2,
                    width: "32px",
                    height: "32px",
                    borderRadius: "999px",
                    border: "1px solid rgba(255,255,255,0.18)",
                    background: "rgba(0,0,0,0.45)",
                    color: isFavorite(photo) ? "#ff5a7a" : "#fff",
                    fontSize: "14px",
                    lineHeight: 1,
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 0,
                  }}
                >
                  ❤
                </button>

                <img
                  src={buildImageUrl(photo.src)}
                  alt={photo.name}
                  loading="lazy"
                  style={{
                    width: "100%",
                    aspectRatio: "3 / 4",
                    objectFit: "cover",
                    display: "block",
                    background: "#111",
                  }}
                />

                <div
                  style={{
                    padding: "10px 12px",
                    fontSize: "13px",
                    color: "rgba(255,255,255,0.75)",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                  title={photo.name}
                >
                  {photo.name}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedPhoto && (
        <div
          onClick={closePhotoViewer}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.88)",
            zIndex: 2000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
          }}
        >
          <button
            onClick={(e) => {
              e.stopPropagation();
              closePhotoViewer();
            }}
            style={{
              position: "absolute",
              top: "20px",
              right: "20px",
              width: "48px",
              height: "48px",
              borderRadius: "999px",
              border: "1px solid rgba(255,255,255,0.22)",
              background: "rgba(255,255,255,0.08)",
              color: "#fff",
              fontSize: "24px",
              cursor: "pointer",
            }}
          >
            ×
          </button>

          {filteredPhotos.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goPrevPhoto();
                }}
                style={viewerArrowLeftStyle}
              >
                ←
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  goNextPhoto();
                }}
                style={viewerArrowRightStyle}
              >
                →
              </button>
            </>
          )}

          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: "min(96vw, 1500px)",
              maxHeight: "92vh",
              width: "100%",
              display: "grid",
              gap: "12px",
              justifyItems: "center",
            }}
          >
            <div
              style={{
                width: "100%",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "12px",
                flexWrap: "wrap",
              }}
            >
              <div
                style={{
                  color: "#fff",
                  fontSize: "16px",
                  fontWeight: "bold",
                }}
              >
                {selectedPhoto.name}
              </div>

              <button
                onClick={() => toggleFavorite(selectedPhoto)}
                style={{
                  height: "40px",
                  padding: "0 14px",
                  borderRadius: "999px",
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: "rgba(255,255,255,0.08)",
                  color: isFavorite(selectedPhoto) ? "#ff5a7a" : "#fff",
                  fontSize: "15px",
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                {isFavorite(selectedPhoto) ? "❤ В избранном" : "♡ В избранное"}
              </button>
            </div>

            <img
              src={buildImageUrl(selectedPhoto.fullSrc || selectedPhoto.src)}
              alt={selectedPhoto.name}
              style={{
                maxWidth: "100%",
                maxHeight: "calc(92vh - 80px)",
                objectFit: "contain",
                display: "block",
                borderRadius: "18px",
                background: "#111",
              }}
            />

            <div
              style={{
                color: "rgba(255,255,255,0.65)",
                fontSize: "14px",
              }}
            >
              {selectedIndex !== null ? `${selectedIndex + 1} / ${filteredPhotos.length}` : ""}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

const backButtonStyle: React.CSSProperties = {
  marginBottom: "24px",
  padding: "12px 18px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "transparent",
  color: "#fff",
  cursor: "pointer",
};

const emptyBlockStyle: React.CSSProperties = {
  minHeight: "240px",
  borderRadius: "20px",
  border: "1px dashed rgba(255,255,255,0.18)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "rgba(255,255,255,0.45)",
  fontSize: "18px",
};

const viewerArrowLeftStyle: React.CSSProperties = {
  position: "absolute",
  left: "20px",
  top: "50%",
  transform: "translateY(-50%)",
  width: "54px",
  height: "54px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.08)",
  color: "#fff",
  fontSize: "24px",
  cursor: "pointer",
};

const viewerArrowRightStyle: React.CSSProperties = {
  position: "absolute",
  right: "20px",
  top: "50%",
  transform: "translateY(-50%)",
  width: "54px",
  height: "54px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.08)",
  color: "#fff",
  fontSize: "24px",
  cursor: "pointer",
};