export default function PrivateGalleryPage() {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#050505",
        color: "#ffffff",
        padding: "40px",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
        }}
      >
        <h1 style={{ marginTop: 0, fontSize: "48px" }}>Приватная галерея</h1>

        <p
          style={{
            fontSize: "22px",
            color: "rgba(255,255,255,0.8)",
            marginBottom: "32px",
          }}
        >
          Эту страницу можно открыть только по прямой ссылке.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "20px",
          }}
        >
          <div
            style={{
              height: "260px",
              borderRadius: "24px",
              background: "#1a1a1a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "rgba(255,255,255,0.6)",
              fontSize: "20px",
            }}
          >
            Фото 1
          </div>

          <div
            style={{
              height: "260px",
              borderRadius: "24px",
              background: "#1a1a1a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "rgba(255,255,255,0.6)",
              fontSize: "20px",
            }}
          >
            Фото 2
          </div>

          <div
            style={{
              height: "260px",
              borderRadius: "24px",
              background: "#1a1a1a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "rgba(255,255,255,0.6)",
              fontSize: "20px",
            }}
          >
            Фото 3
          </div>
        </div>
      </div>
    </main>
  );
}