"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";

type ApiSuccessResponse = {
  ok?: boolean;
  requires_pin?: boolean;
  pin_hint?: string;
  link?: {
    token: string;
    child_id: string;
  };
  project?: {
    id: string;
    slug: string;
    title: string;
    personal_photos_link: string;
  };
  error?: string;
};

export default function OpenPublicPage() {
  const params = useParams();
  const token = String(params.token || "");
  const [loading, setLoading] = useState(true);
  const [requiresPin, setRequiresPin] = useState(false);
  const [pinValue, setPinValue] = useState("");
  const [pinHint, setPinHint] = useState("");
  const [errorText, setErrorText] = useState("");
  const [verifyingPin, setVerifyingPin] = useState(false);

  const openProjectFolder = useCallback((json: ApiSuccessResponse) => {
    const slug = json.project?.slug || "";
    const childId = json.link?.child_id || "";

    if (!slug || !childId) {
      setErrorText("Ссылка недействительна");
      setLoading(false);
      return;
    }

    window.location.replace(
      `/project/${encodeURIComponent(slug)}/personal?folder=${encodeURIComponent(childId)}&shared=1&token=${encodeURIComponent(token)}`
    );
  }, [token]);

  const checkAccess = useCallback(async () => {
    if (!token) {
      setErrorText("Ссылка недействительна");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/public-link/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      const json = (await response.json()) as ApiSuccessResponse;

      if (!response.ok) {
        setErrorText(json?.error || "Ссылка недействительна или просрочена");
        setLoading(false);
        return;
      }

      if (json.requires_pin) {
        setRequiresPin(true);
        setPinHint(json.pin_hint || "");
        setLoading(false);
        return;
      }

      openProjectFolder(json);
    } catch (error) {
      console.error("Ошибка проверки публичной ссылки:", error);
      setErrorText("Не удалось открыть ссылку");
      setLoading(false);
    }
  }, [openProjectFolder, token]);

  useEffect(() => {
    checkAccess();
  }, [checkAccess]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!pinValue.trim()) {
      setErrorText("Введите PIN-код");
      return;
    }

    setVerifyingPin(true);
    setErrorText("");

    try {
      const response = await fetch(`/api/public-link/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ pin: pinValue.trim() }),
      });
      const json = (await response.json()) as ApiSuccessResponse;

      if (!response.ok) {
        setErrorText(json?.error || "Неверный PIN-код");
        setVerifyingPin(false);
        return;
      }

      setPinValue("");
      setVerifyingPin(false);
      await checkAccess();
    } catch (error) {
      console.error("Ошибка проверки PIN-кода:", error);
      setErrorText("Не удалось проверить PIN-код");
      setVerifyingPin(false);
    }
  }

  if (loading) {
    return (
      <main style={pageStyle}>
        <div style={cardStyle}>Открываю ссылку...</div>
      </main>
    );
  }

  if (requiresPin) {
    return (
      <main style={pageStyle}>
        <div style={cardStyle}>
          <div style={titleStyle}>Введите PIN-код</div>
          {pinHint ? <div style={hintStyle}>Подсказка: {pinHint}</div> : null}
          <form onSubmit={handleSubmit} style={formStyle}>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={pinValue}
              onChange={(event) => setPinValue(event.target.value)}
              placeholder="PIN-код"
              style={inputStyle}
            />
            <button type="submit" disabled={verifyingPin} style={buttonStyle}>
              {verifyingPin ? "Проверка..." : "Открыть"}
            </button>
          </form>
          {errorText ? <div style={errorStyle}>{errorText}</div> : null}
        </div>
      </main>
    );
  }

  return (
    <main style={pageStyle}>
      <div style={cardStyle}>{errorText || "Ссылка недействительна"}</div>
    </main>
  );
}

const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  background: "#000",
  color: "#fff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
  fontFamily: "Arial, sans-serif",
};

const cardStyle: React.CSSProperties = {
  width: "100%",
  maxWidth: "420px",
  borderRadius: "24px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "#0f0f0f",
  padding: "28px",
  boxSizing: "border-box",
};

const titleStyle: React.CSSProperties = {
  fontSize: "30px",
  fontWeight: "bold",
  marginBottom: "14px",
};

const hintStyle: React.CSSProperties = {
  fontSize: "14px",
  color: "rgba(255,255,255,0.64)",
  marginBottom: "16px",
  lineHeight: 1.5,
};

const formStyle: React.CSSProperties = {
  display: "grid",
  gap: "12px",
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

const buttonStyle: React.CSSProperties = {
  height: "52px",
  borderRadius: "999px",
  border: "none",
  background: "#ffffff",
  color: "#000000",
  fontSize: "15px",
  fontWeight: "bold",
  cursor: "pointer",
};

const errorStyle: React.CSSProperties = {
  marginTop: "14px",
  fontSize: "14px",
  color: "#ffb3b3",
};
