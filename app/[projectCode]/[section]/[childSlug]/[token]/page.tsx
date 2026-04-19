"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

export default function OpenGalleryPage() {
  const params = useParams();
  const router = useRouter();

  const token = String(params?.token || "");
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    if (!token) {
      setErrorText("Ссылка недействительна");
      return;
    }

    router.replace(`/open/${encodeURIComponent(token)}`);
  }, [token, router]);

  return (
    <main className="min-h-screen bg-black flex items-center justify-center">
      <div className="rounded-3xl border border-white/10 bg-white/5 px-10 py-6 text-white text-3xl">
        {errorText || "Открываю ссылку..."}
      </div>
    </main>
  );
}