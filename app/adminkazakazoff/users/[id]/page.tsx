"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

type ProfileItem = {
  id: string;
  email: string | null;
  studio_name: string | null;
  registered_at: string | null;
  last_seen_at: string | null;
};

type ProjectItem = Record<string, any>;

export default function AdminUserPage() {
  const router = useRouter();
  const params = useParams();
  const ADMIN_EMAIL = "safronov.bryansk@gmail.com";
  const userId = String(params.id || "");

  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<ProfileItem | null>(null);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [profileError, setProfileError] = useState("");
  const [projectsError, setProjectsError] = useState("");

  const formatDate = (value: string | null) => {
    if (!value) return "—";
    return new Date(value).toLocaleString("ru-RU");
  };

  const getProjectTitle = (project: ProjectItem) => {
    return (
      project.title ||
      project.name ||
      project.project_name ||
      project.gallery_name ||
      "Без названия"
    );
  };

  const getProjectSlug = (project: ProjectItem) => {
    return project.slug || project.gallery_slug || project.access_slug || null;
  };

  async function loadProjectsByOwner(id: string) {
    const tryUserId = await supabase
      .from("projects")
      .select("*")
      .eq("user_id", id)
      .order("created_at", { ascending: false });

    if (!tryUserId.error) {
      return { data: tryUserId.data || [], error: null };
    }

    const tryOwnerId = await supabase
      .from("projects")
      .select("*")
      .eq("owner_id", id)
      .order("created_at", { ascending: false });

    if (!tryOwnerId.error) {
      return { data: tryOwnerId.data || [], error: null };
    }

    return { data: [], error: tryOwnerId.error || tryUserId.error };
  }

  useEffect(() => {
    async function loadPage() {
      if (!userId) {
        setProfileError("Не удалось получить id пользователя из адреса.");
        setLoading(false);
        return;
      }

      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;

      if (!user) {
        router.replace("/");
        return;
      }

      if (user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        router.replace("/cabinet");
        return;
      }

      const { data: profileData, error: profileLoadError } = await supabase
        .from("profiles")
        .select("id, email, studio_name, registered_at, last_seen_at")
        .eq("id", userId)
        .single();

      if (profileLoadError) {
        console.error("Ошибка профиля:", profileLoadError);
        setProfileError(profileLoadError.message);
      } else {
        setProfile(profileData);
      }

      const { data: projectsData, error: projectsLoadError } =
        await loadProjectsByOwner(userId);

      if (projectsLoadError) {
        console.error("Ошибка проектов:", projectsLoadError);
        setProjectsError(
          "Проекты пока не подтянулись. Либо таблица называется не projects, либо проекты ещё не хранятся в Supabase."
        );
      } else {
        setProjects(projectsData);
      }

      setLoading(false);
    }

    loadPage();
  }, [userId, router]);

  function openProject(project: ProjectItem) {
    const slug = getProjectSlug(project);

    if (!slug) {
      alert("У этого проекта пока нет ссылки на галерею.");
      return;
    }

    window.open(`/gallery/${slug}`, "_blank");
  }

  if (loading) {
    return (
      <main
        style={{
          minHeight: "100vh",
          background: "#000000",
          color: "#ffffff",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ fontSize: "28px", opacity: 0.8 }}>Загрузка...</div>
      </main>
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#000000",
        color: "#ffffff",
        padding: "32px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div style={{ maxWidth: "1500px", margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            flexWrap: "wrap",
            marginBottom: "28px",
          }}
        >
          <div>
            <button
              onClick={() => router.push("/adminkazakazoff")}
              style={{
                marginBottom: "16px",
                background: "transparent",
                color: "#ffffff",
                border: "1px solid rgba(255,255,255,0.2)",
                borderRadius: "999px",
                padding: "10px 16px",
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              ← Назад
            </button>

            <h1 style={{ margin: 0, fontSize: "42px", fontWeight: "bold" }}>
              {profile?.studio_name || "Без названия"}
            </h1>

            <div
              style={{
                marginTop: "10px",
                fontSize: "16px",
                color: "rgba(255,255,255,0.7)",
                wordBreak: "break-word",
              }}
            >
              {profile?.email || "—"}
            </div>
          </div>
        </div>

        {profileError && (
          <div
            style={{
              marginBottom: "18px",
              padding: "14px 18px",
              borderRadius: "18px",
              border: "1px solid rgba(255,80,80,0.35)",
              color: "#ffb0b0",
              background: "rgba(255,80,80,0.08)",
            }}
          >
            Ошибка профиля: {profileError}
          </div>
        )}

        <div
          style={{
            border: "1px solid rgba(255,255,255,0.12)",
            borderRadius: "24px",
            background: "#0f0f0f",
            padding: "24px",
            marginBottom: "24px",
          }}
        >
          <div style={{ fontSize: "24px", fontWeight: "bold", marginBottom: "18px" }}>
            Данные пользователя
          </div>

          <div style={{ display: "grid", gap: "10px", fontSize: "15px", color: "rgba(255,255,255,0.82)" }}>
            <div>Название студии: {profile?.studio_name || "Без названия"}</div>
            <div>Email: {profile?.email || "—"}</div>
            <div>Дата регистрации: {formatDate(profile?.registered_at || null)}</div>
            <div>Последний онлайн: {formatDate(profile?.last_seen_at || null)}</div>
            <div>ID: {userId}</div>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            marginBottom: "20px",
            flexWrap: "wrap",
          }}
        >
          <h2 style={{ margin: 0, fontSize: "32px", fontWeight: "bold" }}>
            Галереи / проекты
          </h2>

          <div style={{ color: "rgba(255,255,255,0.65)", fontSize: "15px" }}>
            Всего: {projects.length}
          </div>
        </div>

        {projectsError && (
          <div
            style={{
              marginBottom: "18px",
              padding: "14px 18px",
              borderRadius: "18px",
              border: "1px solid rgba(255,180,80,0.35)",
              color: "#ffd79b",
              background: "rgba(255,180,80,0.08)",
            }}
          >
            {projectsError}
          </div>
        )}

        {projects.length === 0 ? (
          <div
            style={{
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "24px",
              background: "#0b0b0b",
              padding: "24px",
              color: "rgba(255,255,255,0.65)",
              fontSize: "16px",
            }}
          >
            Пока нет проектов
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: "18px",
            }}
          >
            {projects.map((project) => (
              <div
                key={project.id}
                style={{
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: "24px",
                  background: "#0f0f0f",
                  padding: "20px",
                }}
              >
                <div style={{ fontSize: "22px", fontWeight: "bold", marginBottom: "12px" }}>
                  {getProjectTitle(project)}
                </div>

                <div style={{ fontSize: "14px", color: "rgba(255,255,255,0.7)", lineHeight: "1.5" }}>
                  <div>ID: {project.id}</div>
                  <div>Создан: {formatDate(project.created_at || null)}</div>
                  <div>Обновлён: {formatDate(project.updated_at || null)}</div>
                  <div>Slug: {getProjectSlug(project) || "—"}</div>
                </div>

                <div style={{ marginTop: "18px" }}>
                  <button
                    onClick={() => openProject(project)}
                    style={{
                      width: "100%",
                      height: "48px",
                      borderRadius: "999px",
                      border: "none",
                      background: "#ffffff",
                      color: "#000000",
                      fontSize: "15px",
                      fontWeight: "bold",
                      cursor: "pointer",
                    }}
                  >
                    Открыть галерею
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}