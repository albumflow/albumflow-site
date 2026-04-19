"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type ProfileItem = {
  id: string;
  email: string | null;
  studio_name: string | null;
  registered_at: string | null;
  last_seen_at: string | null;
};

export default function AdminPage() {
  const router = useRouter();
  const ADMIN_EMAIL = "safronov.bryansk@gmail.com";

  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<ProfileItem[]>([]);
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [sortBy, setSortBy] = useState<"registered_at" | "last_seen_at">("last_seen_at");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  const [settingsUser, setSettingsUser] = useState<ProfileItem | null>(null);
  const [studioNameInput, setStudioNameInput] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [errorText, setErrorText] = useState("");

  async function loadUsers() {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, studio_name, registered_at, last_seen_at");

    if (error) {
      console.error("Ошибка загрузки пользователей:", error);
      setErrorText(error.message);
      setUsers([]);
      return;
    }

    setUsers(data || []);
  }

  useEffect(() => {
    async function loadAdminPage() {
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

      await loadUsers();
      setLoading(false);
    }

    loadAdminPage();
  }, [router]);

  const formatDate = (value: string | null) => {
    if (!value) return "—";
    return new Date(value).toLocaleString("ru-RU");
  };

  const sortedUsers = useMemo(() => {
    return [...users].sort((a, b) => {
      const aValue = a[sortBy] ? new Date(a[sortBy] as string).getTime() : 0;
      const bValue = b[sortBy] ? new Date(b[sortBy] as string).getTime() : 0;
      return sortOrder === "desc" ? bValue - aValue : aValue - bValue;
    });
  }, [users, sortBy, sortOrder]);

  function openUser(userId: string) {
    router.push(`/adminkazakazoff/users/${userId}`);
  }

  function openSettings(user: ProfileItem) {
    setSettingsUser(user);
    setStudioNameInput(user.studio_name || "");
  }

  function closeSettings() {
    setSettingsUser(null);
    setStudioNameInput("");
    setSavingName(false);
  }

  async function saveStudioName() {
    if (!settingsUser) return;

    setSavingName(true);

    const newName = studioNameInput.trim() || "Без названия";

    const { error } = await supabase
      .from("profiles")
      .update({ studio_name: newName })
      .eq("id", settingsUser.id);

    setSavingName(false);

    if (error) {
      alert("Ошибка переименования: " + error.message);
      return;
    }

    setUsers((prev) =>
      prev.map((item) =>
        item.id === settingsUser.id ? { ...item, studio_name: newName } : item
      )
    );

    closeSettings();
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/");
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
      <div style={{ maxWidth: "1600px", margin: "0 auto" }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "16px",
            marginBottom: "28px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "42px", fontWeight: "bold" }}>
              Админ панель
            </h1>
            <div style={{ marginTop: "10px", fontSize: "15px", color: "rgba(255,255,255,0.65)" }}>
              Нажми на пользователя, чтобы открыть его проекты
            </div>
          </div>

          <button
            onClick={handleLogout}
            style={{
              background: "transparent",
              color: "#ffffff",
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: "999px",
              padding: "12px 20px",
              fontSize: "15px",
              cursor: "pointer",
            }}
          >
            Выйти
          </button>
        </div>

        <div
          style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
            marginBottom: "24px",
          }}
        >
          <button
            onClick={() => setViewMode("list")}
            style={{
              background: viewMode === "list" ? "#ffffff" : "transparent",
              color: viewMode === "list" ? "#000000" : "#ffffff",
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: "999px",
              padding: "10px 18px",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            Списком
          </button>

          <button
            onClick={() => setViewMode("grid")}
            style={{
              background: viewMode === "grid" ? "#ffffff" : "transparent",
              color: viewMode === "grid" ? "#000000" : "#ffffff",
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: "999px",
              padding: "10px 18px",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            Квадратиками
          </button>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "registered_at" | "last_seen_at")
            }
            style={{
              background: "#111111",
              color: "#ffffff",
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: "999px",
              padding: "10px 16px",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            <option value="last_seen_at">Сортировка: последний вход</option>
            <option value="registered_at">Сортировка: дата регистрации</option>
          </select>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as "desc" | "asc")}
            style={{
              background: "#111111",
              color: "#ffffff",
              border: "1px solid rgba(255,255,255,0.25)",
              borderRadius: "999px",
              padding: "10px 16px",
              fontSize: "14px",
              cursor: "pointer",
            }}
          >
            <option value="desc">Сначала новые</option>
            <option value="asc">Сначала старые</option>
          </select>
        </div>

        {errorText && (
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
            Ошибка: {errorText}
          </div>
        )}

        {viewMode === "list" ? (
          <div
            style={{
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "24px",
              overflow: "hidden",
              background: "#0b0b0b",
            }}
          >
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "2fr 2fr 1.5fr 1.5fr 80px",
                gap: "12px",
                padding: "18px 20px",
                background: "#141414",
                fontSize: "14px",
                color: "rgba(255,255,255,0.7)",
              }}
            >
              <div>Название студии</div>
              <div>Email</div>
              <div>Дата регистрации</div>
              <div>Последний онлайн</div>
              <div></div>
            </div>

            {sortedUsers.map((user) => (
              <div
                key={user.id}
                onClick={() => openUser(user.id)}
                style={{
                  display: "grid",
                  gridTemplateColumns: "2fr 2fr 1.5fr 1.5fr 80px",
                  gap: "12px",
                  padding: "18px 20px",
                  borderTop: "1px solid rgba(255,255,255,0.08)",
                  fontSize: "15px",
                  cursor: "pointer",
                  alignItems: "center",
                }}
              >
                <div>{user.studio_name || "Без названия"}</div>
                <div>{user.email || "—"}</div>
                <div>{formatDate(user.registered_at)}</div>
                <div>{formatDate(user.last_seen_at)}</div>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openSettings(user);
                    }}
                    style={{
                      width: "42px",
                      height: "42px",
                      borderRadius: "999px",
                      border: "1px solid rgba(255,255,255,0.2)",
                      background: "transparent",
                      color: "#ffffff",
                      cursor: "pointer",
                      fontSize: "18px",
                    }}
                    title="Настройки"
                  >
                    ⚙
                  </button>
                </div>
              </div>
            ))}

            {sortedUsers.length === 0 && (
              <div style={{ padding: "24px", color: "rgba(255,255,255,0.65)" }}>
                Пока нет пользователей
              </div>
            )}
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
              gap: "18px",
            }}
          >
            {sortedUsers.map((user) => (
              <div
                key={user.id}
                onClick={() => openUser(user.id)}
                style={{
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: "24px",
                  background: "#0f0f0f",
                  padding: "20px",
                  cursor: "pointer",
                  position: "relative",
                }}
              >
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    openSettings(user);
                  }}
                  style={{
                    position: "absolute",
                    top: "16px",
                    right: "16px",
                    width: "40px",
                    height: "40px",
                    borderRadius: "999px",
                    border: "1px solid rgba(255,255,255,0.2)",
                    background: "transparent",
                    color: "#ffffff",
                    cursor: "pointer",
                    fontSize: "18px",
                  }}
                  title="Настройки"
                >
                  ⚙
                </button>

                <div style={{ fontSize: "20px", fontWeight: "bold", marginBottom: "10px", paddingRight: "50px" }}>
                  {user.studio_name || "Без названия"}
                </div>

                <div
                  style={{
                    fontSize: "14px",
                    color: "rgba(255,255,255,0.75)",
                    marginBottom: "14px",
                    wordBreak: "break-word",
                  }}
                >
                  {user.email || "—"}
                </div>

                <div style={{ fontSize: "13px", color: "rgba(255,255,255,0.6)" }}>
                  <div style={{ marginBottom: "6px" }}>
                    Регистрация: {formatDate(user.registered_at)}
                  </div>
                  <div>Последний онлайн: {formatDate(user.last_seen_at)}</div>
                </div>
              </div>
            ))}

            {sortedUsers.length === 0 && (
              <div style={{ color: "rgba(255,255,255,0.65)" }}>
                Пока нет пользователей
              </div>
            )}
          </div>
        )}
      </div>

      {settingsUser && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.65)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "#111111",
              border: "1px solid rgba(255,255,255,0.12)",
              borderRadius: "24px",
              padding: "24px",
            }}
          >
            <div style={{ fontSize: "28px", fontWeight: "bold", marginBottom: "10px" }}>
              Настройки
            </div>

            <div
              style={{
                fontSize: "14px",
                color: "rgba(255,255,255,0.65)",
                marginBottom: "18px",
                wordBreak: "break-word",
              }}
            >
              {settingsUser.email || "—"}
            </div>

            <div style={{ fontSize: "14px", marginBottom: "8px", color: "rgba(255,255,255,0.8)" }}>
              Название студии
            </div>

            <input
              type="text"
              value={studioNameInput}
              onChange={(e) => setStudioNameInput(e.target.value)}
              style={{
                width: "100%",
                height: "52px",
                borderRadius: "14px",
                border: "1px solid rgba(255,255,255,0.15)",
                background: "#1a1a1a",
                color: "#ffffff",
                padding: "0 16px",
                fontSize: "16px",
                outline: "none",
                boxSizing: "border-box",
              }}
            />

            <div
              style={{
                display: "flex",
                gap: "12px",
                marginTop: "20px",
              }}
            >
              <button
                onClick={closeSettings}
                style={{
                  flex: 1,
                  height: "52px",
                  borderRadius: "999px",
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: "transparent",
                  color: "#ffffff",
                  fontSize: "15px",
                  cursor: "pointer",
                }}
              >
                Отмена
              </button>

              <button
                onClick={saveStudioName}
                disabled={savingName}
                style={{
                  flex: 1,
                  height: "52px",
                  borderRadius: "999px",
                  border: "none",
                  background: "#ffffff",
                  color: "#000000",
                  fontSize: "15px",
                  fontWeight: "bold",
                  cursor: "pointer",
                }}
              >
                {savingName ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}