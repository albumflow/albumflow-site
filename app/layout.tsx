import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "AlbumFlow",
  description: "Умная галерея для умных фотографов",
};
const blockActionsScript = `
(function () {
  if (typeof window === "undefined") return;
  if (window.__albumflowProtectionLoaded) return;
  window.__albumflowProtectionLoaded = true;
  document.addEventListener("contextmenu", function (event) {
    event.preventDefault();
  }, true);
  document.addEventListener("dragstart", function (event) {
    var target = event.target;
    if (target && (target.tagName === "IMG" || target.tagName === "A")) {
      event.preventDefault();
    }
  }, true);
  document.addEventListener("keydown", function (event) {
    var key = String(event.key || "").toLowerCase();
    if ((event.ctrlKey || event.metaKey) && (key === "s" || key === "u")) {
      event.preventDefault();
    }
  }, true);
})();
`;
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>
        <script dangerouslySetInnerHTML={{ __html: blockActionsScript }} />
        {children}
      </body>
    </html>
  );
}
