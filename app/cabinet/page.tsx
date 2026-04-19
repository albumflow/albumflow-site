"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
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
  group_photos_link: string;
  personal_photos_link: string;
  group_spreads: number;
  public_path: string;
  share_key: string;
  share_enabled: boolean;
  group_public_token: string | null;
  group_public_pin: string | null;
  personal_public_token: string | null;
  personal_public_pin: string | null;
  created_at: string;
  updated_at: string;
};
const PROJECT_SELECT =
  "id, user_id, title, slug, project_number, school_name, class_name, album_type, group_photos_link, personal_photos_link, group_spreads, public_path, share_key, share_enabled, group_public_token, group_public_pin, personal_public_token, personal_public_pin, created_at, updated_at";
function normalizeQuarterValue(value: string) {
  return value.replace(",", ".").trim();
}
function parseQuarterValue(value: string) {
  return Number(normalizeQuarterValue(value));
}
function isQuarterStep(value: number) {
  return Math.abs(value * 4 - Math.round(value * 4)) < 0.000001;
}
function padProjectNumber(num: number) {
  return String(num || 0).padStart(3, "0");
}
function makeSlug() {
  return `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
function normalizePathPart(value: string) {
  return String(value || "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^0-9a-zа-я]+/g, "");
}
function makePublicPath(projectNumber: number, school: string, classValue: string) {
  return normalizePathPart(`${padProjectNumber(projectNumber)}${school}${classValue}`);
}
function makeShareKey() {
  return `${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-6)}`;
}
function makePublicToken() {
  return `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-6)}`;
}
function makeFourDigitPin() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, "0");
}
function formatSchoolAndClass(schoolName: string, className: string) {
  const school = schoolName.trim();
  const classValue = className.trim();
  let schoolText = school;
  if (school) {
    const lower = school.toLowerCase();
    if (lower.includes("школ")) {
      schoolText = school;
    } else if (school.includes("№")) {
      schoolText = `Школа ${school}`;
    } else {
      schoolText = `Школа №${school}`;
    }
  }
  if (!schoolText && !classValue) return "Без данных";
  if (!schoolText) return classValue;
  if (!classValue) return schoolText;
  return `${schoolText} - ${classValue}`;
}
export default function CabinetPage() {
  const router = useRouter();
  const ADMIN_EMAIL = "safronov.bryansk@gmail.com";
  const [loading, setLoading] = useState(true);
  const [creatingProject, setCreatingProject] = useState(false);
  const [userId, setUserId] = useState("");
  const [displayName, setDisplayName] = useState("Без названия");
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [schoolName, setSchoolName] = useState("");
  const [className, setClassName] = useState("");
  const [albumType, setAlbumType] = useState("");
  const [groupPhotosLink, setGroupPhotosLink] = useState("");
  const [personalPhotosLink, setPersonalPhotosLink] = useState("");
  const [groupSpreads, setGroupSpreads] = useState("0");
  const [preparePreviewsText, setPreparePreviewsText] = useState("");
  const sortedProjects = useMemo(() => {
    return [...projects].sort((a, b) => a.project_number - b.project_number);
  }, [projects]);
  async function loadProjects(currentUserId: string) {
    const { data, error } = await supabase
      .from("projects")
      .select(PROJECT_SELECT)
      .eq("user_id", currentUserId)
      .order("project_number", { ascending: true });
    if (error) {
      console.error("Ошибка загрузки проектов:", error);
      setProjects([]);
      return;
    }
    setProjects((data || []) as ProjectItem[]);
  }
  async function loadUser() {
    const { data } = await supabase.auth.getUser();
    const user = data.user;
    if (!user) {
      router.push("/");
      return;
    }
    if (user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
      router.replace("/adminkazakazoff");
      return;
    }
    setUserId(user.id);
    const { data: profileData } = await supabase
      .from("profiles")
      .select("studio_name")
      .eq("id", user.id)
      .maybeSingle();
    const finalName =
      profileData?.studio_name ||
      (typeof user.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : "") ||
      "Без названия";
    setDisplayName(finalName);
    await loadProjects(user.id);
    setLoading(false);
  }
  useEffect(() => {
    loadUser();
  }, []);
  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/");
  }
  function openCreateModal() {
    setSchoolName("");
    setClassName("");
    setAlbumType("");
    setGroupPhotosLink("");
    setPersonalPhotosLink("");
    setGroupSpreads("0");
    setPreparePreviewsText("");
    setIsCreateOpen(true);
  }
  function closeCreateModal() {
    setIsCreateOpen(false);
    setCreatingProject(false);
    setPreparePreviewsText("");
  }

  async function runPreparePreviews(projectSlug: string) {
    setPreparePreviewsText("Готовлю превью для галереи. Не закрывай окно...");
    const response = await fetch(`/api/project/${projectSlug}/prepare-previews`, {
      method: "POST",
    });
    const json = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(json?.error || "Не удалось подготовить превью");
    }
  }
  async function handleCreateProject() {
    const trimmedSchool = schoolName.trim();
    const trimmedClass = className.trim();
    const trimmedAlbumType = albumType.trim();
    const trimmedGroupPhotosLink = groupPhotosLink.trim();
    const trimmedPersonalPhotosLink = personalPhotosLink.trim();
    const groupSpreadsNumber = parseQuarterValue(groupSpreads);
    if (!trimmedSchool) {
      alert("Введите номер школы");
      return;
    }
    if (!trimmedClass) {
      alert("Введите номер класса");
      return;
    }
    if (!trimmedAlbumType) {
      alert("Введите тип альбома");
      return;
    }
    if (!trimmedGroupPhotosLink) {
      alert("Добавь ссылку на общие фото");
      return;
    }
    if (!trimmedPersonalPhotosLink) {
      alert("Добавь ссылку на личные фото");
      return;
    }
    if (!Number.isFinite(groupSpreadsNumber) || groupSpreadsNumber < 0) {
      alert("Количество разворотов с групповыми фото должно быть числом 0 или больше");
      return;
    }
    if (!isQuarterStep(groupSpreadsNumber)) {
      alert("Количество разворотов должно быть кратно 0,25");
      return;
    }
    setCreatingProject(true);
    setPreparePreviewsText("Создаю проект...");
    try {
      const maxNumber =
        sortedProjects.length > 0
          ? Math.max(...sortedProjects.map((project) => project.project_number || 0))
          : 0;
      const nextProjectNumber = maxNumber + 1;
      const slug = makeSlug();
      const title = `${padProjectNumber(nextProjectNumber)} - ${trimmedSchool} - ${trimmedClass}`;
      const { data, error } = await supabase
        .from("projects")
        .insert({
          user_id: userId,
          title,
          slug,
          project_number: nextProjectNumber,
          school_name: trimmedSchool,
          class_name: trimmedClass,
          album_type: trimmedAlbumType,
          group_photos_link: trimmedGroupPhotosLink,
          personal_photos_link: trimmedPersonalPhotosLink,
          group_spreads: groupSpreadsNumber,
          public_path: makePublicPath(nextProjectNumber, trimmedSchool, trimmedClass),
          share_key: makeShareKey(),
          share_enabled: true,
          group_public_token: makePublicToken(),
          group_public_pin: makeFourDigitPin(),
          personal_public_token: makePublicToken(),
          personal_public_pin: makeFourDigitPin(),
        })
        .select(PROJECT_SELECT)
        .single();
      if (error || !data) {
        console.error("Ошибка создания проекта:", error);
        alert("Не удалось создать проект");
        return;
      }
      setProjects((prev) =>
        [...prev, data as ProjectItem].sort((a, b) => a.project_number - b.project_number)
      );
      try {
        await runPreparePreviews(data.slug);
      } catch (prepareError) {
        console.error("Ошибка подготовки превью:", prepareError);
        alert(
          prepareError instanceof Error
            ? `Проект создан, но превью не подготовились: ${prepareError.message}`
            : "Проект создан, но превью не подготовились"
        );
      }
      setIsCreateOpen(false);
      router.push(`/project/${data.slug}`);
    } finally {
      setCreatingProject(false);
      setPreparePreviewsText("");
    }
  }
  function openProject(projectSlug: string) {
    router.push(`/project/${projectSlug}`);
  }
  if (loading) {
    return (
      <main style={pageStyle}>
        <h1 style={{ marginTop: 0, fontSize: "48px" }}>Загрузка...</h1>
      </main>
    );
  }
  return (
    <main style={pageStyle}>
      <div style={headerStyle}>
        <h1 style={titleStyle}>Личный кабинет "{displayName}"</h1>
        <button onClick={handleLogout} style={logoutButtonStyle}>
          Выйти
        </button>
      </div>
      <div style={gridStyle}>
        <button onClick={openCreateModal} style={createProjectCardStyle}>
          <div style={createPlusStyle}>+</div>
          <div style={createTextStyle}>Создать новый проект</div>
        </button>
        {sortedProjects.map((project) => (
          <button
            key={project.id}
            onClick={() => openProject(project.slug)}
            style={projectCardStyle}
            title={`Открыть проект ${padProjectNumber(project.project_number)}`}
          >
            <div style={projectNumberStyle}>{padProjectNumber(project.project_number)}</div>
            <div style={projectSchoolStyle}>
              {formatSchoolAndClass(project.school_name || "", project.class_name || "")}
            </div>
          </button>
        ))}
      </div>
      {sortedProjects.length === 0 && (
        <div style={emptyTextStyle}>Пока нет ни одного проекта</div>
      )}
      {isCreateOpen && (
        <div style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <div style={modalTitleStyle}>Новый проект</div>
            <div style={formGridStyle}>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Номер школы</div>
                <input
                  type="text"
                  placeholder="Например: 158"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Номер класса</div>
                <input
                  type="text"
                  placeholder="Например: 11Г"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Тип альбома</div>
                <input
                  type="text"
                  placeholder="Например: Премиум"
                  value={albumType}
                  onChange={(e) => setAlbumType(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Ссылка на общие фото</div>
                <input
                  type="text"
                  placeholder="Вставь ссылку"
                  value={groupPhotosLink}
                  onChange={(e) => setGroupPhotosLink(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Ссылка на личные фото</div>
                <input
                  type="text"
                  placeholder="Вставь ссылку"
                  value={personalPhotosLink}
                  onChange={(e) => setPersonalPhotosLink(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Кол-во разворотов с групповыми фото</div>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Например: 2,75"
                  value={groupSpreads}
                  onChange={(e) => setGroupSpreads(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>
            <div style={helperTextStyle}>Можно вводить 0,25 / 0,5 / 0,75 / 1 / 1,25 и так далее.</div>
            {preparePreviewsText && (
              <div style={progressTextStyle}>{preparePreviewsText}</div>
            )}
            <div style={modalButtonsRowStyle}>
              <button onClick={closeCreateModal} style={secondaryButtonStyle}>
                Отмена
              </button>
              <button
                onClick={handleCreateProject}
                disabled={creatingProject}
                style={primaryButtonStyle}
              >
                {creatingProject ? "Создание..." : "Создать"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  background: "#000000",
  color: "#ffffff",
  padding: "40px",
  fontFamily: "Arial, sans-serif",
};
const headerStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: "20px",
  flexWrap: "wrap",
  marginBottom: "36px",
};
const titleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: "48px",
  lineHeight: 1.1,
};
const logoutButtonStyle: React.CSSProperties = {
  padding: "14px 24px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.22)",
  background: "transparent",
  color: "#ffffff",
  fontSize: "16px",
  cursor: "pointer",
};
const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 280px))",
  justifyContent: "flex-start",
  gap: "24px",
};
const createProjectCardStyle: React.CSSProperties = {
  width: "280px",
  minHeight: "320px",
  borderRadius: "28px",
  border: "1px dashed rgba(255,255,255,0.35)",
  background: "transparent",
  color: "#ffffff",
  cursor: "pointer",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "20px",
  padding: "24px",
};
const createPlusStyle: React.CSSProperties = {
  width: "84px",
  height: "84px",
  borderRadius: "22px",
  border: "1px solid rgba(255,255,255,0.22)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "52px",
  lineHeight: 1,
};
const createTextStyle: React.CSSProperties = {
  fontSize: "26px",
  fontWeight: "bold",
  lineHeight: 1.2,
  textAlign: "center",
  maxWidth: "210px",
};
const projectCardStyle: React.CSSProperties = {
  width: "280px",
  minHeight: "320px",
  borderRadius: "28px",
  border: "1px solid rgba(255,255,255,0.15)",
  background: "#0d0d0d",
  color: "#ffffff",
  cursor: "pointer",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  padding: "28px 22px",
  textAlign: "center",
};
const projectNumberStyle: React.CSSProperties = {
  fontSize: "58px",
  fontWeight: "bold",
  lineHeight: 1,
  marginBottom: "20px",
};
const projectSchoolStyle: React.CSSProperties = {
  fontSize: "24px",
  lineHeight: 1.25,
  color: "rgba(255,255,255,0.84)",
};
const emptyTextStyle: React.CSSProperties = {
  marginTop: "28px",
  fontSize: "20px",
  color: "rgba(255,255,255,0.6)",
};
const modalOverlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.72)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "20px",
  zIndex: 1000,
};
const modalCardStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: "660px",
  background: "#111111",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "24px",
  padding: "24px",
};
const modalTitleStyle: React.CSSProperties = {
  fontSize: "30px",
  fontWeight: "bold",
  marginBottom: "20px",
};
const formGridStyle: React.CSSProperties = {
  display: "grid",
  gap: "14px",
};
const fieldWrapStyle: React.CSSProperties = {
  display: "grid",
  gap: "8px",
};
const fieldLabelStyle: React.CSSProperties = {
  fontSize: "14px",
  color: "rgba(255,255,255,0.78)",
};
const inputStyle: React.CSSProperties = {
  width: "100%",
  height: "54px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.15)",
  background: "#1a1a1a",
  color: "#ffffff",
  padding: "0 16px",
  fontSize: "16px",
  outline: "none",
  boxSizing: "border-box",
};
const helperTextStyle: React.CSSProperties = {
  marginTop: "12px",
  fontSize: "13px",
  color: "rgba(255,255,255,0.45)",
};
const modalButtonsRowStyle: React.CSSProperties = {
  display: "flex",
  gap: "12px",
  marginTop: "22px",
};
const primaryButtonStyle: React.CSSProperties = {
  flex: 1,
  height: "52px",
  borderRadius: "999px",
  border: "none",
  background: "#ffffff",
  color: "#000000",
  fontSize: "15px",
  fontWeight: "bold",
  cursor: "pointer",
};
const secondaryButtonStyle: React.CSSProperties = {
  flex: 1,
  height: "52px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "transparent",
  color: "#ffffff",
  fontSize: "15px",
  cursor: "pointer",
};
const progressTextStyle: React.CSSProperties = {
  marginTop: "14px",
  padding: "12px 14px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "#181818",
  color: "rgba(255,255,255,0.78)",
  fontSize: "14px",
  lineHeight: 1.45,
};
