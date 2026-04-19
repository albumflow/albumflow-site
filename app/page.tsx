"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const router = useRouter();
  const ADMIN_EMAIL = "safronov.bryansk@gmail.com";

  const [checkingSession, setCheckingSession] = useState(true);

  const [isOpen, setIsOpen] = useState(false);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [registerStep, setRegisterStep] = useState<"form" | "confirm">("form");

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");

  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function upsertProfile(params: {
    id: string;
    email: string;
    studioName: string;
    isAdmin: boolean;
  }) {
    const now = new Date().toISOString();

    const { error } = await supabase.from("profiles").upsert(
      {
        id: params.id,
        email: params.email,
        studio_name: params.studioName || "Без названия",
        is_admin: params.isAdmin,
        registered_at: now,
        last_seen_at: now,
      },
      { onConflict: "id" }
    );

    if (error) {
      console.error("Ошибка upsertProfile:", error);
      throw error;
    }
  }

  async function updateLastSeen(userId: string) {
    const { error } = await supabase
      .from("profiles")
      .update({
        last_seen_at: new Date().toISOString(),
      })
      .eq("id", userId);

    if (error) {
      console.error("Ошибка updateLastSeen:", error);
    }
  }

  async function ensureProfile(user: {
    id: string;
    email?: string | null;
    user_metadata?: { display_name?: string };
  }) {
    const userEmail = user.email?.toLowerCase() || "";
    const isAdmin = userEmail === ADMIN_EMAIL.toLowerCase();

    const fallbackName =
      user.user_metadata?.display_name?.trim() ||
      user.email?.split("@")[0] ||
      "Без названия";

    const { data: existingProfile, error: selectError } = await supabase
      .from("profiles")
      .select("id, studio_name")
      .eq("id", user.id)
      .maybeSingle();

    if (selectError) {
      console.error("Ошибка проверки profiles:", selectError);
      throw selectError;
    }

    if (!existingProfile) {
      await upsertProfile({
        id: user.id,
        email: user.email || "",
        studioName: fallbackName,
        isAdmin,
      });
      return;
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        email: user.email || "",
        is_admin: isAdmin,
        last_seen_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (updateError) {
      console.error("Ошибка обновления profiles:", updateError);
      throw updateError;
    }
  }

  useEffect(() => {
    async function checkSession() {
      try {
        const { data, error } = await supabase.auth.getUser();

        if (error) {
          console.error("Ошибка getUser:", error);
          setCheckingSession(false);
          return;
        }

        if (data.user) {
          try {
            await ensureProfile(data.user);
          } catch (profileError) {
            console.error("Ошибка ensureProfile:", profileError);
          }

          const isAdmin =
            data.user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

          router.replace(isAdmin ? "/adminkazakazoff" : "/cabinet");
          return;
        }

        setCheckingSession(false);
      } catch (err) {
        console.error("Ошибка checkSession:", err);
        setCheckingSession(false);
      }
    }

    checkSession();
  }, [router]);

  const resetForm = () => {
    setDisplayName("");
    setEmail("");
    setPassword("");
    setCode("");
    setMessage("");
    setLoading(false);
    setRegisterStep("form");
    setShowLoginPassword(false);
    setShowRegisterPassword(false);
  };

  const closeModal = () => {
    setIsOpen(false);
    resetForm();
  };

  const openLogin = () => {
    resetForm();
    setMode("login");
    setIsOpen(true);
  };

  const openRegister = () => {
    resetForm();
    setMode("register");
    setIsOpen(true);
  };

  async function handleLogin(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setMessage("Ошибка: " + error.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        try {
          await ensureProfile(data.user);
          await updateLastSeen(data.user.id);
        } catch (profileError) {
          console.error("Ошибка после входа:", profileError);
        }
      }

      const userEmail = data.user?.email?.toLowerCase() || email.toLowerCase();
      const isAdmin = userEmail === ADMIN_EMAIL.toLowerCase();

      closeModal();
      router.replace(isAdmin ? "/adminkazakazoff" : "/cabinet");
    } catch (err) {
      console.error("Ошибка handleLogin:", err);
      setMessage("Ошибка входа");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            display_name: displayName,
          },
        },
      });

      if (error) {
        setMessage("Ошибка: " + error.message);
        return;
      }

      setRegisterStep("confirm");
      setMessage("Код отправлен на почту");
    } catch (err) {
      console.error("Ошибка handleRegister:", err);
      setMessage("Ошибка регистрации");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: "email",
      });

      if (error) {
        setMessage("Ошибка: " + error.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        const userEmail = data.user.email || email;
        const isAdmin = userEmail.toLowerCase() === ADMIN_EMAIL.toLowerCase();

        try {
          await upsertProfile({
            id: data.user.id,
            email: userEmail,
            studioName:
              displayName.trim() || userEmail.split("@")[0] || "Без названия",
            isAdmin,
          });
        } catch (profileError) {
          console.error("Ошибка после подтверждения:", profileError);
        }
      }

      const userEmail = data.user?.email?.toLowerCase() || email.toLowerCase();
      const isAdmin = userEmail === ADMIN_EMAIL.toLowerCase();

      closeModal();
      router.replace(isAdmin ? "/adminkazakazoff" : "/cabinet");
    } catch (err) {
      console.error("Ошибка handleConfirmCode:", err);
      setMessage("Ошибка подтверждения");
    } finally {
      setLoading(false);
    }
  }

  if (checkingSession) {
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
        position: "relative",
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "24px 40px",
        }}
      >
        <div style={{ fontSize: "32px", fontWeight: "bold" }}>AlbumFlow</div>

        <nav style={{ display: "flex", gap: "28px", fontSize: "18px" }}>
          <a href="#about">О Albumflow</a>
          <a href="#examples">Примеры</a>
          <a href="#pricing">Тарифы</a>
          <a href="#faq">FAQ</a>
        </nav>

        <button
          onClick={openLogin}
          style={{
            background: "transparent",
            color: "#ffffff",
            border: "1px solid #ffffff",
            borderRadius: "999px",
            padding: "12px 24px",
            fontSize: "16px",
            cursor: "pointer",
          }}
        >
          ВОЙТИ
        </button>
      </header>

      <section
        style={{
          minHeight: "calc(100vh - 88px)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          textAlign: "center",
          padding: "20px",
        }}
      >
        <h1
          style={{
            margin: 0,
            fontSize: "72px",
            fontWeight: "bold",
          }}
        >
          AlbumFlow
        </h1>

        <p
          style={{
            marginTop: "24px",
            fontSize: "28px",
            maxWidth: "900px",
            lineHeight: "1.3",
          }}
        >
          УМНАЯ ГАЛЕРЕЯ ДЛЯ УМНЫХ ФОТОГРАФОВ
        </p>
      </section>

      {isOpen && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.65)",
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            padding: "20px",
            zIndex: 1000,
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "460px",
              background: "#111111",
              border: "1px solid rgba(255,255,255,0.15)",
              borderRadius: "24px",
              padding: "28px",
              boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "20px",
              }}
            >
              <div style={{ fontSize: "28px", fontWeight: "bold" }}>
                {mode === "login"
                  ? "Вход"
                  : registerStep === "form"
                  ? "Регистрация"
                  : "Подтверждение"}
              </div>

              <button
                onClick={closeModal}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#ffffff",
                  fontSize: "28px",
                  cursor: "pointer",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                marginBottom: "20px",
              }}
            >
              <button
                onClick={openLogin}
                style={{
                  flex: 1,
                  padding: "12px 14px",
                  borderRadius: "999px",
                  border:
                    mode === "login"
                      ? "1px solid #ffffff"
                      : "1px solid rgba(255,255,255,0.15)",
                  background: mode === "login" ? "#ffffff" : "transparent",
                  color: mode === "login" ? "#000000" : "#ffffff",
                  fontSize: "15px",
                  cursor: "pointer",
                }}
              >
                Вход
              </button>

              <button
                onClick={openRegister}
                style={{
                  flex: 1,
                  padding: "12px 14px",
                  borderRadius: "999px",
                  border:
                    mode === "register"
                      ? "1px solid #ffffff"
                      : "1px solid rgba(255,255,255,0.15)",
                  background: mode === "register" ? "#ffffff" : "transparent",
                  color: mode === "register" ? "#000000" : "#ffffff",
                  fontSize: "15px",
                  cursor: "pointer",
                }}
              >
                Регистрация
              </button>
            </div>

            {mode === "login" && (
              <form onSubmit={handleLogin}>
                <div style={{ marginBottom: "14px" }}>
                  <div
                    style={{
                      fontSize: "14px",
                      marginBottom: "8px",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    Электронная почта
                  </div>

                  <input
                    type="email"
                    placeholder="name@mail.ru"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                    required
                  />
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <div
                    style={{
                      fontSize: "14px",
                      marginBottom: "8px",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    Пароль
                  </div>

                  <div style={{ position: "relative" }}>
                    <input
                      type={showLoginPassword ? "text" : "password"}
                      placeholder="Введите пароль"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{
                        width: "100%",
                        height: "52px",
                        borderRadius: "14px",
                        border: "1px solid rgba(255,255,255,0.15)",
                        background: "#1a1a1a",
                        color: "#ffffff",
                        padding: "0 52px 0 16px",
                        fontSize: "16px",
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                      required
                    />

                    <button
                      type="button"
                      onClick={() => setShowLoginPassword((prev) => !prev)}
                      style={{
                        position: "absolute",
                        top: "50%",
                        right: "12px",
                        transform: "translateY(-50%)",
                        width: "32px",
                        height: "32px",
                        borderRadius: "10px",
                        border: "none",
                        background: "transparent",
                        color: "rgba(255,255,255,0.75)",
                        cursor: "pointer",
                        fontSize: "18px",
                        lineHeight: 1,
                      }}
                      title={showLoginPassword ? "Скрыть пароль" : "Показать пароль"}
                    >
                      {showLoginPassword ? "🙈" : "👁"}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  style={{
                    width: "100%",
                    height: "54px",
                    borderRadius: "999px",
                    border: "none",
                    background: "#ffffff",
                    color: "#000000",
                    fontSize: "16px",
                    fontWeight: "bold",
                    cursor: "pointer",
                  }}
                  disabled={loading}
                >
                  {loading ? "Вход..." : "Войти"}
                </button>
              </form>
            )}

            {mode === "register" && registerStep === "form" && (
              <form onSubmit={handleRegister}>
                <div style={{ marginBottom: "14px" }}>
                  <div
                    style={{
                      fontSize: "14px",
                      marginBottom: "8px",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    Ваше имя / наименование
                  </div>

                  <input
                    type="text"
                    placeholder="Например: Андрей / Фотостудия"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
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
                    required
                  />
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <div
                    style={{
                      fontSize: "14px",
                      marginBottom: "8px",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    Электронная почта
                  </div>

                  <input
                    type="email"
                    placeholder="name@mail.ru"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                    required
                  />
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <div
                    style={{
                      fontSize: "14px",
                      marginBottom: "8px",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    Пароль
                  </div>

                  <div style={{ position: "relative" }}>
                    <input
                      type={showRegisterPassword ? "text" : "password"}
                      placeholder="Введите пароль"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{
                        width: "100%",
                        height: "52px",
                        borderRadius: "14px",
                        border: "1px solid rgba(255,255,255,0.15)",
                        background: "#1a1a1a",
                        color: "#ffffff",
                        padding: "0 52px 0 16px",
                        fontSize: "16px",
                        outline: "none",
                        boxSizing: "border-box",
                      }}
                      required
                      minLength={6}
                    />

                    <button
                      type="button"
                      onClick={() => setShowRegisterPassword((prev) => !prev)}
                      style={{
                        position: "absolute",
                        top: "50%",
                        right: "12px",
                        transform: "translateY(-50%)",
                        width: "32px",
                        height: "32px",
                        borderRadius: "10px",
                        border: "none",
                        background: "transparent",
                        color: "rgba(255,255,255,0.75)",
                        cursor: "pointer",
                        fontSize: "18px",
                        lineHeight: 1,
                      }}
                      title={showRegisterPassword ? "Скрыть пароль" : "Показать пароль"}
                    >
                      {showRegisterPassword ? "🙈" : "👁"}
                    </button>
                  </div>
                </div>

                <div
                  style={{
                    marginBottom: "18px",
                    padding: "14px",
                    borderRadius: "14px",
                    background: "#181818",
                    border: "1px solid rgba(255,255,255,0.08)",
                    fontSize: "14px",
                    lineHeight: "1.45",
                    color: "rgba(255,255,255,0.75)",
                  }}
                >
                  На почту придёт код подтверждения.
                </div>

                <button
                  type="submit"
                  style={{
                    width: "100%",
                    height: "54px",
                    borderRadius: "999px",
                    border: "none",
                    background: "#ffffff",
                    color: "#000000",
                    fontSize: "16px",
                    fontWeight: "bold",
                    cursor: "pointer",
                  }}
                  disabled={loading}
                >
                  {loading ? "Отправка..." : "Получить код"}
                </button>
              </form>
            )}

            {mode === "register" && registerStep === "confirm" && (
              <form onSubmit={handleConfirmCode}>
                <div style={{ marginBottom: "14px" }}>
                  <div
                    style={{
                      fontSize: "14px",
                      marginBottom: "8px",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    Электронная почта
                  </div>

                  <input
                    type="email"
                    value={email}
                    readOnly
                    style={{
                      width: "100%",
                      height: "52px",
                      borderRadius: "14px",
                      border: "1px solid rgba(255,255,255,0.15)",
                      background: "#1a1a1a",
                      color: "rgba(255,255,255,0.7)",
                      padding: "0 16px",
                      fontSize: "16px",
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                </div>

                <div style={{ marginBottom: "14px" }}>
                  <div
                    style={{
                      fontSize: "14px",
                      marginBottom: "8px",
                      color: "rgba(255,255,255,0.8)",
                    }}
                  >
                    Код из письма
                  </div>

                  <input
                    type="text"
                    placeholder="Введите код"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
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
                    required
                  />
                </div>

                <button
                  type="submit"
                  style={{
                    width: "100%",
                    height: "54px",
                    borderRadius: "999px",
                    border: "none",
                    background: "#ffffff",
                    color: "#000000",
                    fontSize: "16px",
                    fontWeight: "bold",
                    cursor: "pointer",
                  }}
                  disabled={loading}
                >
                  {loading ? "Проверка..." : "Подтвердить"}
                </button>
              </form>
            )}

            {message && (
              <div
                style={{
                  marginTop: "16px",
                  fontSize: "14px",
                  color: "rgba(255,255,255,0.82)",
                  lineHeight: "1.4",
                }}
              >
                {message}
              </div>
            )}

            <div
              style={{
                marginTop: "18px",
                textAlign: "center",
                fontSize: "14px",
                color: "rgba(255,255,255,0.7)",
              }}
            >
              {mode === "login" ? (
                <>
                  Нет аккаунта?{" "}
                  <button
                    onClick={openRegister}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#ffffff",
                      cursor: "pointer",
                      textDecoration: "underline",
                      fontSize: "14px",
                    }}
                  >
                    Зарегистрироваться
                  </button>
                </>
              ) : (
                <>
                  Уже есть аккаунт?{" "}
                  <button
                    onClick={openLogin}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#ffffff",
                      cursor: "pointer",
                      textDecoration: "underline",
                      fontSize: "14px",
                    }}
                  >
                    Войти
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}