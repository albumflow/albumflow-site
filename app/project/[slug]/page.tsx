"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import * as XLSX from "xlsx";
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
type SelectionRow = {
  layout_key: string;
  slot_key: string;
  photo_name: string | null;
  photo_src?: string | null;
  photo_full_src?: string | null;
  scope_key?: string | null;
};
const PROJECT_SELECT =
  "id, user_id, title, slug, project_number, school_name, class_name, album_type, group_photos_link, personal_photos_link, group_spreads, public_path, share_key, share_enabled, group_public_token, group_public_pin, personal_public_token, personal_public_pin, created_at, updated_at";
const GROUP_DONE_SCOPE_TYPE = "group_done";
const GROUP_DONE_LAYOUT_KEY = "__group_done__";
const GROUP_DONE_SLOT_KEY = "done";
const GROUP_HISTORY_META_SCOPE_TYPE = "group_history_meta";
const GROUP_HISTORY_MAIN_SCOPE_TYPE = "group_history_main";
const GROUP_HISTORY_EXTRA_SCOPE_TYPE = "group_history_extra";
const GROUP_HISTORY_VARIANT_SCOPE_TYPE = "group_history_variant";
const GROUP_HISTORY_ORDER_SCOPE_TYPE = "group_history_order";
function padProjectNumber(num: number) {
  return String(num || 0).padStart(3, "0");
}
function normalizeQuarterValue(value: string) {
  return value.replace(",", ".").trim();
}
function parseQuarterValue(value: string) {
  return Number(normalizeQuarterValue(value));
}
function isQuarterStep(value: number) {
  return Math.abs(value * 4 - Math.round(value * 4)) < 0.000001;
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
function formatQuarterValue(value: number) {
  if (!Number.isFinite(value)) return "0";
  const text = Number(value)
    .toFixed(2)
    .replace(/\.00$/, "")
    .replace(/(\.\d)0$/, "$1");
  return text.replace(".", ",");
}
function sanitizeFileName(value: string) {
  return value.replace(/[\\/:*?"<>|]/g, "").trim();
}
function extractLastFourDigits(fileName: string | null) {
  const safeName = String(fileName || "").replace(/\.[^.]+$/, "");
  const match = safeName.match(/(\d{4})(?!.*\d)/);
  return match ? match[1] : "";
}
function createQuarterSlots(quarterCount: number): string[] {
  if (quarterCount <= 0) return [];
  if (quarterCount === 1) return ["slot-4"];
  if (quarterCount === 2) return ["slot-2", "slot-4"];
  if (quarterCount === 3) return ["slot-2", "slot-3", "slot-4"];
  return ["slot-1", "slot-2", "slot-3", "slot-4"];
}
function buildGroupLayouts(groupSpreads: number) {
  const safeValue = Math.max(0, Number(groupSpreads) || 0);
  const fullCount = Math.floor(safeValue);
  const fraction = safeValue - fullCount;
  const quarterCount = Math.round(fraction * 4);
  const layouts: Array<{
    key: string;
    title: string;
    slots: string[];
  }> = [];
  if (quarterCount > 0) {
    layouts.push({
      key: "group-layout-1",
      title: "1-й групповой разворот",
      slots: createQuarterSlots(quarterCount),
    });
  }
  for (let i = 0; i < fullCount; i += 1) {
    layouts.push({
      key: `group-layout-${layouts.length + 1}`,
      title: `${layouts.length + 1}-й групповой разворот`,
      slots: createQuarterSlots(4),
    });
  }
  return layouts;
}
function makePublicToken() {
  return `${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-6)}`;
}
function makeFourDigitPin() {
  return String(Math.floor(Math.random() * 10000)).padStart(4, "0");
}
function getFileNameFromDisposition(disposition: string | null, fallback: string) {
  if (!disposition) return fallback;
  const utfMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1]);
    } catch {
      return utfMatch[1];
    }
  }
  const simpleMatch = disposition.match(/filename="?([^"]+)"?/i);
  if (simpleMatch?.[1]) {
    return simpleMatch[1];
  }
  return fallback;
}
function DownloadExcelIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <path
        d="M12 3v9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M8.5 8.8 12 12.3l3.5-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M5 14.5v3.2A1.3 1.3 0 0 0 6.3 19h11.4a1.3 1.3 0 0 0 1.3-1.3v-3.2"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function HistoryClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
      style={{ display: "block" }}
    >
      <circle
        cx="12"
        cy="12"
        r="8.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <path
        d="M12 7.6v4.9l3.2 1.9"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function formatHistoryDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export default function ProjectFolderPage() {
  const params = useParams();
  const router = useRouter();
  const slug = String(params.slug || "");
  const [loading, setLoading] = useState(true);
  const [project, setProject] = useState<ProjectItem | null>(null);
  const [copiedType, setCopiedType] = useState<"" | "group" | "personal">("");
  const [exportingExcel, setExportingExcel] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [deletingProject, setDeletingProject] = useState(false);
  const [schoolName, setSchoolName] = useState("");
  const [className, setClassName] = useState("");
  const [albumType, setAlbumType] = useState("");
  const [groupSpreads, setGroupSpreads] = useState("0");
  const [groupPhotosLink, setGroupPhotosLink] = useState("");
  const [personalPhotosLink, setPersonalPhotosLink] = useState("");
  const [groupSelectionDone, setGroupSelectionDone] = useState(false);
  const [historySnapshots, setHistorySnapshots] = useState<
    Array<{ scopeKey: string; createdAt: string }>
  >([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [restoringHistoryKey, setRestoringHistoryKey] = useState("");
  async function ensurePublicAccessFields(projectRow: ProjectItem) {
    const patch: Partial<
      Pick<
        ProjectItem,
        | "group_public_token"
        | "group_public_pin"
        | "personal_public_token"
        | "personal_public_pin"
      >
    > = {};
    if (!projectRow.group_public_token) {
      patch.group_public_token = makePublicToken();
    }
    if (!projectRow.group_public_pin) {
      patch.group_public_pin = makeFourDigitPin();
    }
    if (!projectRow.personal_public_token) {
      patch.personal_public_token = makePublicToken();
    }
    if (!projectRow.personal_public_pin) {
      patch.personal_public_pin = makeFourDigitPin();
    }
    if (Object.keys(patch).length === 0) {
      return projectRow;
    }
    const { data, error } = await supabase
      .from("projects")
      .update(patch)
      .eq("id", projectRow.id)
      .select(PROJECT_SELECT)
      .single();
    if (error || !data) {
      console.error("Ошибка автосоздания публичных токенов и PIN:", error);
      return {
        ...projectRow,
        ...patch,
      };
    }
    return data as ProjectItem;
  }
  async function loadGroupSelectionDone(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("id")
      .eq("project_id", projectId)
      .eq("scope_type", GROUP_DONE_SCOPE_TYPE)
      .eq("scope_key", "main")
      .eq("layout_key", GROUP_DONE_LAYOUT_KEY)
      .eq("slot_key", GROUP_DONE_SLOT_KEY)
      .maybeSingle();
    if (error) {
      console.error("Ошибка загрузки статуса выбора групповых фото:", error);
      setGroupSelectionDone(false);
      return;
    }
    setGroupSelectionDone(Boolean(data));
  }
  async function loadGroupHistory(projectId: string) {
    setLoadingHistory(true);
    const { data, error } = await supabase
      .from("layout_selections")
      .select("scope_key, photo_name")
      .eq("project_id", projectId)
      .eq("scope_type", GROUP_HISTORY_META_SCOPE_TYPE);
    setLoadingHistory(false);
    if (error) {
      console.error("Ошибка загрузки истории групповых фото:", error);
      setHistorySnapshots([]);
      return;
    }
    const rows = Array.isArray(data)
      ? data
          .map((item: any) => ({
            scopeKey: String(item.scope_key || ""),
            createdAt: String(item.photo_name || ""),
          }))
          .filter((item) => item.scopeKey)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      : [];
    setHistorySnapshots(rows);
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
        .select(PROJECT_SELECT)
        .eq("slug", slug)
        .single();
      if (error) {
        console.error("Ошибка проекта:", error);
        setLoading(false);
        return;
      }
      const prepared = await ensurePublicAccessFields(data as ProjectItem);
      setProject(prepared);
      setSchoolName(prepared.school_name || "");
      setClassName(prepared.class_name || "");
      setAlbumType(prepared.album_type || "");
      setGroupSpreads(formatQuarterValue(prepared.group_spreads || 0));
      setGroupPhotosLink(prepared.group_photos_link || "");
      setPersonalPhotosLink(prepared.personal_photos_link || "");
      await Promise.all([loadGroupSelectionDone(prepared.id), loadGroupHistory(prepared.id)]);
      setLoading(false);
    }
    loadProject();
  }, [slug, router]);
  useEffect(() => {
    if (!project?.id) return;
    const channel = supabase
      .channel(`project-folder-live-${project.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "layout_selections",
          filter: `project_id=eq.${project.id}`,
        },
        (payload) => {
          const row = ((payload.new || payload.old) ?? {}) as {
            scope_type?: string;
            scope_key?: string;
            layout_key?: string;
            slot_key?: string;
          };
          if (row.scope_type === GROUP_HISTORY_META_SCOPE_TYPE) {
            const snapshotKey = String((row as any).scope_key || "");
            const createdAt = String((row as any).photo_name || "");
            if (!snapshotKey) {
              return;
            }
            setHistorySnapshots((prev) => {
              if (payload.eventType === "DELETE") {
                return prev.filter((item) => item.scopeKey !== snapshotKey);
              }
              const next = prev.filter((item) => item.scopeKey !== snapshotKey);
              next.push({ scopeKey: snapshotKey, createdAt });
              next.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
              return next;
            });
            return;
          }
          if (
            row.scope_type !== GROUP_DONE_SCOPE_TYPE ||
            row.scope_key !== "main" ||
            row.layout_key !== GROUP_DONE_LAYOUT_KEY ||
            row.slot_key !== GROUP_DONE_SLOT_KEY
          ) {
            return;
          }
          if (payload.eventType === "DELETE") {
            setGroupSelectionDone(false);
            return;
          }
          setGroupSelectionDone(true);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [project?.id]);
  async function openHistory() {
    if (!project) return;
    setIsHistoryOpen(true);
    await loadGroupHistory(project.id);
  }
  async function handleRestoreGroupHistory(scopeKey: string) {
    if (!project || !scopeKey || restoringHistoryKey) return;
    setRestoringHistoryKey(scopeKey);
    const scopePairs = [
      { snapshot: GROUP_HISTORY_MAIN_SCOPE_TYPE, current: "group" },
      { snapshot: GROUP_HISTORY_EXTRA_SCOPE_TYPE, current: "group_extra" },
      { snapshot: GROUP_HISTORY_VARIANT_SCOPE_TYPE, current: "group_variant" },
      { snapshot: GROUP_HISTORY_ORDER_SCOPE_TYPE, current: "group_order" },
    ];
    const loaded = await Promise.all(
      scopePairs.map(async (pair) => {
        const result = await supabase
          .from("layout_selections")
          .select("layout_key, slot_key, photo_name, photo_src, photo_full_src")
          .eq("project_id", project.id)
          .eq("scope_type", pair.snapshot)
          .eq("scope_key", scopeKey);
        return { ...pair, ...result };
      })
    );
    const failedLoad = loaded.find((item) => item.error);
    if (failedLoad?.error) {
      console.error("Ошибка загрузки точки восстановления:", failedLoad.error);
      setRestoringHistoryKey("");
      alert("Не удалось загрузить точку восстановления");
      return;
    }
    const deleteResults = await Promise.all([
      supabase
        .from("layout_selections")
        .delete()
        .match({ project_id: project.id, scope_type: "group", scope_key: "main" }),
      supabase
        .from("layout_selections")
        .delete()
        .match({ project_id: project.id, scope_type: "group_extra", scope_key: "main" }),
      supabase
        .from("layout_selections")
        .delete()
        .match({ project_id: project.id, scope_type: "group_variant", scope_key: "main" }),
      supabase
        .from("layout_selections")
        .delete()
        .match({ project_id: project.id, scope_type: "group_order", scope_key: "main" }),
      supabase
        .from("layout_selections")
        .delete()
        .match({
          project_id: project.id,
          scope_type: GROUP_DONE_SCOPE_TYPE,
          scope_key: "main",
          layout_key: GROUP_DONE_LAYOUT_KEY,
          slot_key: GROUP_DONE_SLOT_KEY,
        }),
    ]);
    const failedDelete = deleteResults.find((item) => item.error);
    if (failedDelete?.error) {
      console.error("Ошибка восстановления точки выбора:", failedDelete.error);
      setRestoringHistoryKey("");
      alert("Не удалось восстановить точку выбора");
      return;
    }
    const restoreRows = loaded.flatMap((item) =>
      (Array.isArray(item.data) ? item.data : []).map((row: SelectionRow) => ({
        project_id: project.id,
        scope_type: item.current,
        scope_key: "main",
        layout_key: row.layout_key || "",
        slot_key: row.slot_key || "",
        photo_name: row.photo_name || "",
        photo_src: row.photo_src || "",
        photo_full_src: row.photo_full_src || "",
      }))
    );
    if (restoreRows.length > 0) {
      const { error: insertError } = await supabase.from("layout_selections").insert(restoreRows);
      if (insertError) {
        console.error("Ошибка восстановления точки выбора:", insertError);
        setRestoringHistoryKey("");
        alert("Не удалось восстановить точку выбора");
        return;
      }
    }
    const { error: doneError } = await supabase.from("layout_selections").insert({
      project_id: project.id,
      scope_type: GROUP_DONE_SCOPE_TYPE,
      scope_key: "main",
      layout_key: GROUP_DONE_LAYOUT_KEY,
      slot_key: GROUP_DONE_SLOT_KEY,
      photo_name: "__group_done__",
      photo_src: "",
      photo_full_src: "",
    });
    setRestoringHistoryKey("");
    if (doneError) {
      console.error("Ошибка восстановления статуса выбора:", doneError);
      alert("Не удалось восстановить точку выбора");
      return;
    }
    setGroupSelectionDone(true);
    setIsHistoryOpen(false);
  }
  function openSettings() {
    if (!project) return;
    setSchoolName(project.school_name || "");
    setClassName(project.class_name || "");
    setAlbumType(project.album_type || "");
    setGroupSpreads(formatQuarterValue(project.group_spreads || 0));
    setGroupPhotosLink(project.group_photos_link || "");
    setPersonalPhotosLink(project.personal_photos_link || "");
    setIsSettingsOpen(true);
  }
  function closeSettings() {
    if (savingSettings || deletingProject) return;
    setIsSettingsOpen(false);
  }
  function getSharedLink(type: "group" | "personal") {
    if (type === "group") {
      if (!project?.group_public_token) return "";
      return `${window.location.origin}/open/group/${project.group_public_token}`;
    }
    if (!project?.share_key) return "";
    return `${window.location.origin}/open/${project.share_key}/personal`;
  }
  async function copyLink(type: "group" | "personal") {
    const link = getSharedLink(type);
    if (!link) {
      alert("Не удалось собрать ссылку");
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopiedType(type);
      setTimeout(() => setCopiedType(""), 1500);
    } catch {
      alert("Не удалось скопировать ссылку");
    }
  }
  async function handleExportGroupExcel() {
    if (!project || exportingExcel) return;
    setExportingExcel(true);
    try {
      const [
        { data: selections, error: selectionsError },
        { data: extraRows, error: extraRowsError },
      ] = await Promise.all([
        supabase
          .from("layout_selections")
          .select("layout_key, slot_key, photo_name")
          .eq("project_id", project.id)
          .eq("scope_type", "group")
          .eq("scope_key", "main"),
        supabase
          .from("layout_selections")
          .select("id")
          .eq("project_id", project.id)
          .eq("scope_type", "group_extra")
          .eq("scope_key", "main"),
      ]);
      if (selectionsError || extraRowsError) {
        console.error("Ошибка выгрузки Excel:", selectionsError || extraRowsError);
        alert("Не удалось собрать данные для Excel");
        return;
      }
      const typedSelections = Array.isArray(selections) ? (selections as SelectionRow[]) : [];
      const extraCount = Array.isArray(extraRows) ? extraRows.length : 0;
      const layouts = buildGroupLayouts((project.group_spreads || 0) + extraCount);
      const photoBySlot = new Map<string, string>();
      for (const row of typedSelections) {
        const number = extractLastFourDigits(row.photo_name);
        photoBySlot.set(`${row.layout_key}__${row.slot_key}`, number);
      }
      const bodyRows = layouts.map((layout) => {
        const numbers = layout.slots.map((slotKey) => {
          return photoBySlot.get(`${layout.key}__${slotKey}`) || "";
        });
        return [layout.title, ...numbers];
      });
      const maxPhotosInRow = Math.max(1, ...bodyRows.map((row) => row.length - 1));
      const sheetData = [
        ["Развороты", ...Array.from({ length: maxPhotosInRow }, () => "")],
        ...bodyRows.map((row) => {
          const filled = [...row];
          while (filled.length < maxPhotosInRow + 1) {
            filled.push("");
          }
          return filled;
        }),
      ];
      const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
      worksheet["!cols"] = [
        { wch: 28 },
        ...Array.from({ length: maxPhotosInRow }, () => ({ wch: 12 })),
      ];
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Групповые фото");
      const arrayBuffer = XLSX.write(workbook, {
        bookType: "xlsx",
        type: "array",
        compression: true,
      });
      const fileName = sanitizeFileName(
        `${padProjectNumber(project.project_number)}. Школа ${project.school_name}, класс ${project.class_name} групповые фото.xlsx`
      );
      const blob = new Blob([arrayBuffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Ошибка выгрузки Excel:", error);
      alert("Не удалось выгрузить Excel");
    } finally {
      setExportingExcel(false);
    }
  }
async function handleExportPersonalExcel() {
  if (!project || exportingExcel) return;
  setExportingExcel(true);

  try {
    const ExcelJSImport = await import("exceljs");
    const ExcelJS = (ExcelJSImport as any).default || ExcelJSImport;

    type FolderItem = {
      name: string;
      path: string;
    };

    type ExportSelectionRow = {
      id?: string | null;
      scope_key: string | null;
      layout_key: string | null;
      slot_key: string | null;
      photo_name: string | null;
      photo_src?: string | null;
      photo_full_src?: string | null;
    };

    type ExportOrderRow = {
      scope_key: string | null;
      layout_key: string | null;
      slot_key: string | null;
    };

    type ExportVariantRow = {
      scope_key: string | null;
      layout_key: string | null;
      photo_name: string | null;
    };

    type LayoutVariant =
      | "grid-4h"
      | "2h-1v"
      | "3v-1h"
      | "2v"
      | "1h-full"
      | "2h-4v"
      | "q1-1v"
      | "q1-2v"
      | "q2-1v-full"
      | "q2-2v"
      | "q2-1h-top-2v-bottom"
      | "q3-1v-right-1h-left-bottom"
      | "q3-2h-2v-left-bottom"
      | "q3-3v"
      | "cover-back-v"
      | "cover-back-2h"
      | "vignette";

    const GROUP_SCOPE_TYPE = "group";
    const GROUP_ORDER_SCOPE_TYPE = "group_order";
    const GROUP_VARIANT_SCOPE_TYPE = "group_variant";
    const PRINT_20X30_SCOPE_TYPE = "group_print_20x30";
    const COVER_LAYOUT_KEY = "cover-layout";
    const VIGNETTE_LAYOUT_KEY = "vignette-layout";

    function normalizeLayoutVariant(value: string | null | undefined): LayoutVariant {
      if (value === "2h-1v") return value;
      if (value === "3v-1h") return value;
      if (value === "2v") return value;
      if (value === "1h-full") return value;
      if (value === "2h-4v") return value;
      if (value === "q1-1v") return value;
      if (value === "q1-2v") return value;
      if (value === "q2-1v-full") return value;
      if (value === "q2-2v") return value;
      if (value === "q2-1h-top-2v-bottom") return value;
      if (value === "q3-1v-right-1h-left-bottom") return value;
      if (value === "q3-2h-2v-left-bottom") return value;
      if (value === "q3-3v") return value;
      if (value === "cover-back-v") return value;
      if (value === "cover-back-2h") return value;
      if (value === "vignette") return value;
      return "2h-1v";
    }

    function uniqueStrings(values: string[]) {
      return Array.from(new Set(values.filter(Boolean)));
    }

    function getFolderDisplayName(path: string) {
      const parts = String(path || "").split("/").filter(Boolean);
      return parts[parts.length - 1] || "Ребёнок";
    }

    function getSpreadOrderNumber(layoutKey: string) {
      const groupMatch = String(layoutKey || "").match(/^group-layout-(\d+)$/);
      if (groupMatch) return Number(groupMatch[1]) || 0;
      if (layoutKey === "personal-main") return 1;
      const extraMatch = String(layoutKey || "").match(/^extra-(\d+)$/);
      if (extraMatch) return (Number(extraMatch[1]) || 0) + 1;
      return 0;
    }

    function isSpreadLayoutKey(layoutKey: string) {
      return getSpreadOrderNumber(layoutKey) > 0;
    }

    function createQuarterSlotKeys(quarterCount: number): string[] {
      if (quarterCount <= 0) return [];
      if (quarterCount === 1) return ["slot-4"];
      if (quarterCount === 2) return ["slot-2", "slot-4"];
      if (quarterCount === 3) return ["slot-2", "slot-3", "slot-4"];
      return ["slot-1", "slot-2", "slot-3", "slot-4"];
    }

    function createSpreadSlotKeys(variant: LayoutVariant): string[] {
      if (variant === "q1-1v") return ["slot-1"];
      if (variant === "q1-2v") return ["slot-1", "slot-2"];
      if (variant === "q2-1v-full") return ["slot-1"];
      if (variant === "q2-2v") return ["slot-1", "slot-2"];
      if (variant === "q2-1h-top-2v-bottom") return ["slot-1", "slot-2", "slot-3"];
      if (variant === "q3-1v-right-1h-left-bottom") return ["slot-1", "slot-2"];
      if (variant === "q3-2h-2v-left-bottom") return ["slot-1", "slot-2", "slot-3", "slot-4"];
      if (variant === "q3-3v") return ["slot-1", "slot-2", "slot-3"];
      if (variant === "2h-1v") return ["slot-1", "slot-2", "slot-3"];
      if (variant === "3v-1h") return ["slot-1", "slot-2", "slot-3", "slot-4"];
      if (variant === "2v") return ["slot-1", "slot-2"];
      if (variant === "1h-full") return ["slot-1"];
      if (variant === "2h-4v") return ["slot-1", "slot-2", "slot-3", "slot-4", "slot-5", "slot-6"];
      if (variant === "grid-4h") return createQuarterSlotKeys(4);
      return ["slot-1", "slot-2", "slot-3"];
    }

    function createCoverSlotKeys(variant: LayoutVariant): string[] {
      if (variant === "cover-back-2h") {
        return ["cover-back-top", "cover-back-bottom", "cover-front"];
      }
      return ["cover-back", "cover-front"];
    }

    function applySpreadLayoutOrder(
      spreadLayoutKeys: string[],
      folderOrderRows: ExportOrderRow[]
    ) {
      const spreadSet = new Set(spreadLayoutKeys);
      const orderedFromRows = folderOrderRows
        .slice()
        .sort((a, b) => String(a.slot_key || "").localeCompare(String(b.slot_key || "")))
        .map((row) => row.layout_key || "")
        .filter((key) => spreadSet.has(key));

      return uniqueStrings([
        ...orderedFromRows,
        ...spreadLayoutKeys.sort((a, b) => getSpreadOrderNumber(a) - getSpreadOrderNumber(b)),
      ]);
    }

    function extractPhotoLabel(fileName: string | null) {
      const digits = extractLastFourDigits(fileName);
      if (digits) return digits;
      return String(fileName || "").replace(/\.[^.]+$/, "").trim();
    }

    function formatPrintPhotos(rows: ExportSelectionRow[]) {
      const grouped = new Map<string, number>();

      for (const row of rows) {
        const label = extractPhotoLabel(row.photo_name);
        if (!label) continue;
        grouped.set(label, (grouped.get(label) || 0) + 1);
      }

      return Array.from(grouped.entries())
        .map(([label, count]) => (count > 1 ? `${label} (${count} шт)` : label))
        .join(", ");
    }

    const [
      foldersResponse,
      selectionsResponse,
      orderResponse,
      variantResponse,
      printResponse,
    ] = await Promise.all([
      fetch(
        `/api/yandex-browser?mode=list-folders&publicKey=${encodeURIComponent(project.personal_photos_link)}`,
        { cache: "no-store" }
      ),
      supabase
        .from("layout_selections")
        .select("scope_key, layout_key, slot_key, photo_name, photo_src, photo_full_src")
        .eq("project_id", project.id)
        .eq("scope_type", GROUP_SCOPE_TYPE),
      supabase
        .from("layout_selections")
        .select("scope_key, layout_key, slot_key")
        .eq("project_id", project.id)
        .eq("scope_type", GROUP_ORDER_SCOPE_TYPE),
      supabase
        .from("layout_selections")
        .select("scope_key, layout_key, photo_name")
        .eq("project_id", project.id)
        .eq("scope_type", GROUP_VARIANT_SCOPE_TYPE),
      supabase
        .from("layout_selections")
        .select("scope_key, layout_key, slot_key, photo_name, photo_src, photo_full_src")
        .eq("project_id", project.id)
        .eq("scope_type", PRINT_20X30_SCOPE_TYPE),
    ]);

    let foldersFromDisk: FolderItem[] = [];
    if (foldersResponse.ok) {
      const foldersJson = await foldersResponse.json();
      foldersFromDisk = Array.isArray(foldersJson?.folders) ? foldersJson.folders : [];
    }

    if (selectionsResponse.error) {
      throw new Error("Не удалось загрузить данные личных разворотов");
    }

    if (orderResponse.error) {
      throw new Error("Не удалось загрузить порядок личных разворотов");
    }

    if (variantResponse.error) {
      throw new Error("Не удалось загрузить комбинации личных разворотов");
    }

    if (printResponse.error) {
      throw new Error("Не удалось загрузить фото на печать 20х30");
    }

    const selections = Array.isArray(selectionsResponse.data)
      ? (selectionsResponse.data as ExportSelectionRow[])
      : [];

    const orderRows = Array.isArray(orderResponse.data)
      ? (orderResponse.data as ExportOrderRow[])
      : [];

    const variantRows = Array.isArray(variantResponse.data)
      ? (variantResponse.data as ExportVariantRow[])
      : [];

    const printRows = Array.isArray(printResponse.data)
      ? (printResponse.data as ExportSelectionRow[])
      : [];

    const allScopeKeys = uniqueStrings([
      ...foldersFromDisk.map((folder) => folder.path),
      ...selections.map((row) => row.scope_key || ""),
      ...orderRows.map((row) => row.scope_key || ""),
      ...variantRows.map((row) => row.scope_key || ""),
      ...printRows.map((row) => row.scope_key || ""),
    ]).filter((scopeKey) => scopeKey !== "main");

    const folderMap = new Map<string, FolderItem>();

    for (const folder of foldersFromDisk) {
      folderMap.set(folder.path, folder);
    }

    for (const scopeKey of allScopeKeys) {
      if (!folderMap.has(scopeKey)) {
        folderMap.set(scopeKey, {
          name: getFolderDisplayName(scopeKey),
          path: scopeKey,
        });
      }
    }

    const folders = Array.from(folderMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name, "ru")
    );

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet("Личные развороты", {
      views: [{ state: "frozen", xSplit: 1, ySplit: 2 }],
    });

    worksheet.properties.defaultRowHeight = 15.6;

    const columnWidths = [
      19.7, // A
      9.5,  // B
      8.0,  // C
      13.0, // D
      8.8,  // E
      18.0, // F
      13.0, 13.0, 13.0, 13.0, // G:J
      13.0, 13.0, 13.0, 13.0, // K:N
      13.0, 13.0, 13.0, 13.0, // O:R
      13.0, 13.0, 13.0, 13.0, // S:V
      13.0, 13.0, 13.0, 13.0, // W:Z
    ];

    columnWidths.forEach((width, index) => {
      worksheet.getColumn(index + 1).width = width;
    });

    worksheet.getRow(1).height = 21.6;

    worksheet.mergeCells("A1:A2");
    worksheet.mergeCells("B1:B2");
    worksheet.mergeCells("C1:D1");
    worksheet.mergeCells("E1:E2");
    worksheet.mergeCells("F1:F2");
    worksheet.mergeCells("G1:J1");
    worksheet.mergeCells("K1:N1");
    worksheet.mergeCells("O1:R1");
    worksheet.mergeCells("S1:V1");
    worksheet.mergeCells("W1:Z1");

    worksheet.getCell("A1").value = "Фамилия Имя";
    worksheet.getCell("B1").value = "Обложка";
    worksheet.getCell("C1").value = "Задняя обложка";
    worksheet.getCell("E1").value = "Виньетка";
    worksheet.getCell("F1").value = "Фото 20х30 см";
    worksheet.getCell("G1").value = "1-й разворот";
    worksheet.getCell("K1").value = "2-й разворот";
    worksheet.getCell("O1").value = "3-й разворот";
    worksheet.getCell("S1").value = "4-й разворот";
    worksheet.getCell("W1").value = "5-й разворот";

    worksheet.getCell("C2").value = "Фото 1";
    worksheet.getCell("D2").value = "Фото 2";

    worksheet.getCell("G2").value = "Фото 1";
    worksheet.getCell("H2").value = "Фото 2";
    worksheet.getCell("I2").value = "Фото 3";
    worksheet.getCell("J2").value = "Фото 4";

    worksheet.getCell("K2").value = "Фото 1";
    worksheet.getCell("L2").value = "Фото 2";
    worksheet.getCell("M2").value = "Фото 3";
    worksheet.getCell("N2").value = "Фото 4";

    worksheet.getCell("O2").value = "Фото 1";
    worksheet.getCell("P2").value = "Фото 2";
    worksheet.getCell("Q2").value = "Фото 3";
    worksheet.getCell("R2").value = "Фото 4";

    worksheet.getCell("S2").value = "Фото 1";
    worksheet.getCell("T2").value = "Фото 2";
    worksheet.getCell("U2").value = "Фото 3";
    worksheet.getCell("V2").value = "Фото 4";

    worksheet.getCell("W2").value = "Фото 1";
    worksheet.getCell("X2").value = "Фото 2";
    worksheet.getCell("Y2").value = "Фото 3";
    worksheet.getCell("Z2").value = "Фото 4";

    const thinBorder = {
      top: { style: "thin" as const, color: { argb: "FF808080" } },
      left: { style: "thin" as const, color: { argb: "FF808080" } },
      bottom: { style: "thin" as const, color: { argb: "FF808080" } },
      right: { style: "thin" as const, color: { argb: "FF808080" } },
    };

    const headerFill = {
      type: "pattern" as const,
      pattern: "solid" as const,
      fgColor: { argb: "FFD9E2F3" },
    };

    for (let row = 1; row <= 2; row += 1) {
      for (let col = 1; col <= 26; col += 1) {
        const cell = worksheet.getCell(row, col);
        cell.border = thinBorder;
        cell.fill = headerFill;
        cell.alignment = {
          horizontal: "center",
          vertical: "middle",
          wrapText: true,
        };
        cell.font = {
          name: "Calibri",
          size: row === 1 ? 12 : 10,
          bold: row === 1,
        };
      }
    }

    if (folders.length === 0) {
      const row = worksheet.getRow(3);
      row.getCell(1).value = "Нет данных";
    } else {
      let excelRow = 3;

      for (const folder of folders) {
        const folderSelections = selections.filter(
          (row) => (row.scope_key || "") === folder.path
        );

        const folderOrderRows = orderRows.filter(
          (row) => (row.scope_key || "") === folder.path
        );

        const folderVariantRows = variantRows.filter(
          (row) => (row.scope_key || "") === folder.path
        );

        const folderPrintRows = printRows.filter(
          (row) => (row.scope_key || "") === folder.path
        );

        const variantMap = new Map<string, LayoutVariant>();
        for (const row of folderVariantRows) {
          const layoutKey = row.layout_key || "";
          if (!layoutKey) continue;
          variantMap.set(layoutKey, normalizeLayoutVariant(row.photo_name));
        }

        const photoBySlot = new Map<string, string>();
        for (const row of folderSelections) {
          const layoutKey = row.layout_key || "";
          const slotKey = row.slot_key || "";
          if (!layoutKey || !slotKey) continue;
          photoBySlot.set(
            `${layoutKey}__${slotKey}`,
            extractPhotoLabel(row.photo_name)
          );
        }

        const spreadLayoutKeys = uniqueStrings([
          ...folderSelections.map((row) => row.layout_key || "").filter(isSpreadLayoutKey),
          ...folderOrderRows.map((row) => row.layout_key || "").filter(isSpreadLayoutKey),
          ...folderVariantRows.map((row) => row.layout_key || "").filter(isSpreadLayoutKey),
        ]);

        const orderedSpreadLayoutKeys = applySpreadLayoutOrder(
          spreadLayoutKeys,
          folderOrderRows
        );

        const rowValues = new Array(26).fill("");

        rowValues[0] = folder.name;

        rowValues[1] =
          photoBySlot.get(`${COVER_LAYOUT_KEY}__cover-front`) ||
          photoBySlot.get("cover__cover-front") ||
          "";

        const coverVariant = variantMap.get(COVER_LAYOUT_KEY) || "cover-back-v";
        const coverSlotKeys = createCoverSlotKeys(coverVariant);

        if (coverSlotKeys.includes("cover-back-top") || coverSlotKeys.includes("cover-back-bottom")) {
          rowValues[2] =
            photoBySlot.get(`${COVER_LAYOUT_KEY}__cover-back-top`) ||
            photoBySlot.get("cover__cover-back-top") ||
            "";
          rowValues[3] =
            photoBySlot.get(`${COVER_LAYOUT_KEY}__cover-back-bottom`) ||
            photoBySlot.get("cover__cover-back-bottom") ||
            "";
        } else {
          rowValues[2] =
            photoBySlot.get(`${COVER_LAYOUT_KEY}__cover-back`) ||
            photoBySlot.get("cover__cover-back") ||
            "";
          rowValues[3] = "";
        }

        rowValues[4] =
          photoBySlot.get(`${VIGNETTE_LAYOUT_KEY}__vignette-main`) ||
          photoBySlot.get("vignette__vignette-main") ||
          "";

        rowValues[5] = formatPrintPhotos(folderPrintRows);

        orderedSpreadLayoutKeys.slice(0, 5).forEach((layoutKey, index) => {
          const variant = variantMap.get(layoutKey) || "2h-1v";
          const slotKeys =
            layoutKey === "personal-main" || /^extra-\d+$/.test(layoutKey)
              ? ["left-top", "left-bottom", "right-main", "slot-4"]
              : createSpreadSlotKeys(variant);

          const baseIndex = 6 + index * 4;

          for (let slotIndex = 0; slotIndex < 4; slotIndex += 1) {
            const slotKey = slotKeys[slotIndex];
            rowValues[baseIndex + slotIndex] = slotKey
              ? photoBySlot.get(`${layoutKey}__${slotKey}`) || ""
              : "";
          }
        });

        const row = worksheet.getRow(excelRow);
        row.values = rowValues;

        for (let col = 1; col <= 26; col += 1) {
          const cell = row.getCell(col);
          cell.border = thinBorder;
          cell.font = {
            name: "Calibri",
            size: 12,
          };
          cell.alignment =
            col === 1
              ? { horizontal: "left", vertical: "middle" as const }
              : {
                  horizontal: col === 6 ? "left" : "center",
                  vertical: "middle" as const,
                  wrapText: col === 6,
                };
        }

        excelRow += 1;
      }
    }

    const buffer = await workbook.xlsx.writeBuffer();

    const fileName = sanitizeFileName(
      `${padProjectNumber(project.project_number)}. Школа ${project.school_name}, класс ${project.class_name} личные развороты.xlsx`
    );

    const blob = new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });

    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  } catch (error) {
    console.error("Ошибка выгрузки личного Excel:", error);
    alert("Не удалось выгрузить Excel");
  } finally {
    setExportingExcel(false);
  }
}

  async function handleSaveSettings() {
    if (!project) return;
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
      alert("Количество групповых разворотов должно быть числом 0 или больше");
      return;
    }
    if (!isQuarterStep(groupSpreadsNumber)) {
      alert("Количество групповых разворотов должно быть кратно 0,25");
      return;
    }
    setSavingSettings(true);
    const nextTitle = `${padProjectNumber(project.project_number)} - ${trimmedSchool} - ${trimmedClass}`;
    const nextPublicPath = makePublicPath(project.project_number, trimmedSchool, trimmedClass);
    const { data, error } = await supabase
      .from("projects")
      .update({
        title: nextTitle,
        school_name: trimmedSchool,
        class_name: trimmedClass,
        album_type: trimmedAlbumType,
        group_spreads: groupSpreadsNumber,
        group_photos_link: trimmedGroupPhotosLink,
        personal_photos_link: trimmedPersonalPhotosLink,
        public_path: nextPublicPath,
      })
      .eq("id", project.id)
      .select(PROJECT_SELECT)
      .single();
    setSavingSettings(false);
    if (error) {
      console.error("Ошибка сохранения проекта:", error);
      alert("Не удалось сохранить изменения");
      return;
    }
    setProject(data as ProjectItem);
    setIsSettingsOpen(false);
  }
  async function handleDeleteProject() {
    if (!project) return;
    const agree = window.confirm(
      `Удалить проект ${padProjectNumber(project.project_number)}? Это действие не отменяется.`
    );
    if (!agree) return;
    setDeletingProject(true);
    const { error } = await supabase.from("projects").delete().eq("id", project.id);
    setDeletingProject(false);
    if (error) {
      console.error("Ошибка удаления проекта:", error);
      alert("Не удалось удалить проект");
      return;
    }
    router.push("/cabinet");
  }
  if (loading) {
    return (
      <main style={pageStyle}>
        <h1 style={{ marginTop: 0, fontSize: "42px" }}>Загрузка...</h1>
      </main>
    );
  }
  if (!project) {
    return (
      <main style={pageStyle}>
        <button onClick={() => router.push("/cabinet")} style={backButtonStyle}>
          ← Назад
        </button>
        <h1 style={{ marginTop: 0, fontSize: "42px" }}>Проект не найден</h1>
      </main>
    );
  }
  const topText = `${padProjectNumber(project.project_number)}. Школа ${project.school_name || "—"}, класс ${project.class_name || "—"}`;
  return (
    <main style={pageStyle}>
      <button onClick={() => router.push("/cabinet")} style={backButtonStyle}>
        ← Назад
      </button>
      <div style={infoCardStyle}>
        <button onClick={openSettings} style={settingsButtonStyle} title="Настройки проекта">
          ⚙
        </button>
        <div style={infoTitleStyle}>{topText}</div>
        <div style={albumTypeLineStyle}>Тип альбома: {project.album_type || "—"}</div>
      </div>
      <div style={foldersGridStyle}>
        <div
          style={folderCardStyle}
          onClick={() => router.push(`/project/${slug}/group`)}
          title="Открыть папку"
        >
          <div style={folderContentStyle}>
            <div style={folderTopMetaRowStyle}>
              <div style={folderMetaInlineStyle}>
                <span style={folderPinLabelStyle}>PIN</span>
                <span style={folderPinValueCompactStyle}>{project.group_public_pin || "—"}</span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  copyLink("group");
                }}
                style={copyIconButtonStyle}
                title={copiedType === "group" ? "Ссылка скопирована" : "Копировать ссылку"}
              >
                {copiedType === "group" ? "✓" : "⧉"}
              </button>
            </div>
            <div style={folderIconStyle}>📁</div>
            <div style={folderTitleStyle}>Групповые развороты</div>
            <div style={folderTextStyle}>
              Здесь будут макеты групповых разворотов и общие фотографии класса.
            </div>
            {groupSelectionDone && <div style={folderDoneBadgeStyle}>Фото выбраны</div>}
            <div style={folderBottomActionsOnlyStyle}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleExportGroupExcel();
                }}
                disabled={exportingExcel}
                style={downloadIconButtonStyle}
                title={exportingExcel ? "Выгружаю Excel..." : "Выгрузить данные в Excel"}
                aria-label={exportingExcel ? "Выгружаю Excel..." : "Выгрузить данные в Excel"}
              >
                {exportingExcel ? "…" : <DownloadExcelIcon />}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  void openHistory();
                }}
                style={historyIconButtonStyle}
                title="История выбора"
                aria-label="История выбора"
              >
                <HistoryClockIcon />
              </button>
            </div>
          </div>
        </div>
        <div
          style={folderCardStyle}
          onClick={() => router.push(`/project/${slug}/personal`)}
          title="Открыть папку"
        >
          <div style={folderContentStyle}>
            <div style={folderTopMetaRowStyle}>
              <div style={folderMetaInlineStyle}>
                <span style={folderPinLabelStyle}>PIN</span>
                <span style={folderPinValueCompactStyle}>{project.personal_public_pin || "—"}</span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  copyLink("personal");
                }}
                style={copyIconButtonStyle}
                title={copiedType === "personal" ? "Ссылка скопирована" : "Копировать ссылку"}
              >
                {copiedType === "personal" ? "✓" : "⧉"}
              </button>
            </div>
            <div style={folderIconStyle}>📁</div>
            <div style={folderTitleStyle}>Личные развороты</div>
            <div style={folderTextStyle}>
              Здесь будут папки детей. При входе в папку ребёнка откроются его фото и его макеты.
            </div>
            <div style={folderBottomActionsOnlyStyle}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleExportPersonalExcel();
                }}
                disabled={exportingExcel}
                style={downloadIconButtonStyle}
                title={exportingExcel ? "Выгружаю Excel..." : "Выгрузить данные в Excel"}
                aria-label={exportingExcel ? "Выгружаю Excel..." : "Выгрузить данные в Excel"}
              >
                {exportingExcel ? "…" : <DownloadExcelIcon />}
              </button>
            </div>
          </div>
        </div>
      </div>
      {isHistoryOpen && (
        <div style={modalOverlayStyle}>
          <div style={historyModalCardStyle}>
            <div style={modalTopRowStyle}>
              <div style={modalTitleStyle}>История выбора</div>
              <button onClick={() => setIsHistoryOpen(false)} style={closeButtonStyle}>
                ×
              </button>
            </div>
            {loadingHistory ? (
              <div style={historyEmptyStyle}>Загрузка...</div>
            ) : historySnapshots.length === 0 ? (
              <div style={historyEmptyStyle}>Точек сохранения пока нет</div>
            ) : (
              <div style={historyListStyle}>
                {historySnapshots.map((item, index) => (
                  <div key={item.scopeKey} style={historyItemStyle}>
                    <div>
                      <div style={historyLabelStyle}>Версия {historySnapshots.length - index}</div>
                      <div style={historyTimeStyle}>{formatHistoryDate(item.createdAt)}</div>
                    </div>
                    <button
                      onClick={() => handleRestoreGroupHistory(item.scopeKey)}
                      disabled={restoringHistoryKey === item.scopeKey}
                      style={restoreButtonStyle}
                    >
                      {restoringHistoryKey === item.scopeKey
                        ? "Восстановление..."
                        : "Восстановить"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {isSettingsOpen && (
        <div style={modalOverlayStyle}>
          <div style={modalCardStyle}>
            <div style={modalTopRowStyle}>
              <div style={modalTitleStyle}>Настройки проекта</div>
              <button onClick={closeSettings} style={closeButtonStyle}>
                ×
              </button>
            </div>
            <div style={formGridStyle}>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Номер школы</div>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Номер класса</div>
                <input
                  type="text"
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Тип альбома</div>
                <input
                  type="text"
                  value={albumType}
                  onChange={(e) => setAlbumType(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Групповых разворотов</div>
                <input
                  type="text"
                  inputMode="decimal"
                  value={groupSpreads}
                  onChange={(e) => setGroupSpreads(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Ссылка на общие фото</div>
                <input
                  type="text"
                  value={groupPhotosLink}
                  onChange={(e) => setGroupPhotosLink(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div style={fieldWrapStyle}>
                <div style={fieldLabelStyle}>Ссылка на личные фото</div>
                <input
                  type="text"
                  value={personalPhotosLink}
                  onChange={(e) => setPersonalPhotosLink(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>
            <div style={helperTextStyle}>
              Можно вводить 0,25 / 0,5 / 0,75 / 1 и дальше по той же логике.
            </div>
            <div style={modalButtonsRowStyle}>
              <button
                onClick={handleDeleteProject}
                disabled={savingSettings || deletingProject}
                style={dangerButtonStyle}
              >
                {deletingProject ? "Удаление..." : "Удалить проект"}
              </button>
              <button
                onClick={handleSaveSettings}
                disabled={savingSettings || deletingProject}
                style={primaryButtonStyle}
              >
                {savingSettings ? "Сохранение..." : "Сохранить"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
const pageStyle: CSSProperties = {
  minHeight: "100vh",
  background: "#000",
  color: "#fff",
  padding: "24px",
  fontFamily: "Arial, sans-serif",
};
const backButtonStyle: CSSProperties = {
  marginBottom: "24px",
  padding: "12px 18px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "transparent",
  color: "#fff",
  cursor: "pointer",
};
const infoCardStyle: CSSProperties = {
  width: "100%",
  marginBottom: "24px",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "24px",
  background: "#0f0f0f",
  padding: "24px 28px",
  position: "relative",
};
const infoTitleStyle: CSSProperties = {
  margin: 0,
  fontSize: "30px",
  lineHeight: "1.25",
  fontWeight: "bold",
  paddingRight: "64px",
};
const albumTypeLineStyle: CSSProperties = {
  marginTop: "16px",
  fontSize: "18px",
  color: "rgba(255,255,255,0.78)",
};
const settingsButtonStyle: CSSProperties = {
  position: "absolute",
  top: "18px",
  right: "18px",
  width: "42px",
  height: "42px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "transparent",
  color: "#fff",
  cursor: "pointer",
  fontSize: "18px",
};
const foldersGridStyle: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
  gap: "24px",
};
const folderCardStyle: CSSProperties = {
  minHeight: "280px",
  borderRadius: "28px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "#0f0f0f",
  padding: "24px",
  cursor: "pointer",
  position: "relative",
};
const folderContentStyle: CSSProperties = {
  minHeight: "100%",
  display: "flex",
  flexDirection: "column",
};
const folderTopMetaRowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: "10px",
  marginBottom: "16px",
};
const folderBottomActionsOnlyStyle: CSSProperties = {
  marginTop: "auto",
  paddingTop: "18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "flex-end",
  gap: "10px",
};
const folderMetaInlineStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "10px",
  minHeight: "46px",
  padding: "0 2px",
};
const folderPinLabelStyle: CSSProperties = {
  fontSize: "16px",
  fontWeight: 700,
  color: "rgba(255,255,255,0.68)",
  letterSpacing: "0.3px",
};
const folderPinValueCompactStyle: CSSProperties = {
  fontSize: "24px",
  fontWeight: 700,
  letterSpacing: "3px",
  lineHeight: 1,
};
const copyIconButtonStyle: CSSProperties = {
  width: "46px",
  height: "46px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.03)",
  color: "#fff",
  cursor: "pointer",
  fontSize: "18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  flexShrink: 0,
};
const downloadIconButtonStyle: CSSProperties = {
  width: "46px",
  height: "46px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.03)",
  color: "#fff",
  cursor: "pointer",
  fontSize: "18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  flexShrink: 0,
};
const historyIconButtonStyle: CSSProperties = {
  width: "46px",
  height: "46px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.03)",
  color: "#fff",
  cursor: "pointer",
  fontSize: "18px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  flexShrink: 0,
};
const folderIconStyle: CSSProperties = {
  fontSize: "58px",
  lineHeight: 1,
  marginBottom: "18px",
};
const folderTitleStyle: CSSProperties = {
  fontSize: "30px",
  fontWeight: "bold",
  lineHeight: "1.15",
  marginBottom: "14px",
};
const folderTextStyle: CSSProperties = {
  fontSize: "16px",
  lineHeight: "1.5",
  color: "rgba(255,255,255,0.72)",
};
const folderDoneBadgeStyle: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  marginTop: "18px",
  padding: "8px 14px",
  borderRadius: "999px",
  border: "1px solid rgba(140,255,170,0.22)",
  background: "rgba(90,255,140,0.08)",
  color: "#a8ffbd",
  fontSize: "14px",
  fontWeight: 700,
  width: "fit-content",
};
const modalOverlayStyle: CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.7)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "20px",
  zIndex: 1000,
};
const historyModalCardStyle: CSSProperties = {
  width: "100%",
  maxWidth: "720px",
  background: "#111111",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "24px",
  padding: "24px",
};
const modalCardStyle: CSSProperties = {
  width: "100%",
  maxWidth: "660px",
  background: "#111111",
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "24px",
  padding: "24px",
};
const modalTopRowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "16px",
  marginBottom: "20px",
};
const modalTitleStyle: CSSProperties = {
  fontSize: "30px",
  fontWeight: "bold",
};
const closeButtonStyle: CSSProperties = {
  width: "42px",
  height: "42px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.15)",
  background: "transparent",
  color: "#fff",
  fontSize: "24px",
  cursor: "pointer",
};
const historyEmptyStyle: CSSProperties = {
  minHeight: "120px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "rgba(255,255,255,0.55)",
  fontSize: "16px",
};
const historyListStyle: CSSProperties = {
  display: "grid",
  gap: "12px",
};
const historyItemStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "16px",
  padding: "16px 18px",
  borderRadius: "18px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "#171717",
};
const historyLabelStyle: CSSProperties = {
  fontSize: "16px",
  fontWeight: "bold",
  marginBottom: "4px",
};
const historyTimeStyle: CSSProperties = {
  fontSize: "14px",
  color: "rgba(255,255,255,0.65)",
};
const restoreButtonStyle: CSSProperties = {
  minWidth: "160px",
  height: "44px",
  borderRadius: "999px",
  border: "none",
  background: "#ffffff",
  color: "#000000",
  fontSize: "14px",
  fontWeight: "bold",
  cursor: "pointer",
};
const formGridStyle: CSSProperties = {
  display: "grid",
  gap: "14px",
};
const fieldWrapStyle: CSSProperties = {
  display: "grid",
  gap: "8px",
};
const fieldLabelStyle: CSSProperties = {
  fontSize: "14px",
  color: "rgba(255,255,255,0.78)",
};
const inputStyle: CSSProperties = {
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
const helperTextStyle: CSSProperties = {
  marginTop: "12px",
  fontSize: "13px",
  color: "rgba(255,255,255,0.45)",
};
const modalButtonsRowStyle: CSSProperties = {
  display: "flex",
  gap: "12px",
  marginTop: "22px",
};
const primaryButtonStyle: CSSProperties = {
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
const dangerButtonStyle: CSSProperties = {
  flex: 1,
  height: "52px",
  borderRadius: "999px",
  border: "1px solid rgba(255,120,120,0.35)",
  background: "rgba(255,80,80,0.08)",
  color: "#ffb3b3",
  fontSize: "15px",
  fontWeight: "bold",
  cursor: "pointer",
};
