"use client";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
type ProjectItem = {
  id: string;
  slug: string;
  title: string;
  personal_photos_link: string;
  favorite_photos: string[];
  personal_public_pin: string | null;
};
type FolderItem = {
  name: string;
  path: string;
};
type GalleryPhoto = {
  name: string;
  src: string;
  fullSrc: string;
  photoKey: string;
  folderPath: string;
};
type SelectionRow = {
  id: string;
  layout_key: string;
  slot_key: string;
  photo_name: string;
  photo_src: string;
  photo_full_src: string;
};
type PrintSelectionGroup = {
  photoKey: string;
  rows: SelectionRow[];
};
type PrintPhotoEntry = {
  photo: GalleryPhoto;
  photoKey: string;
  count: number;
};
type ActiveSlot = {
  layoutKey: string;
  slotKey: string;
} | null;
type TouchDragState = {
  photo: GalleryPhoto;
  x: number;
  y: number;
  width: number;
  height: number;
} | null;
type SlotOrientation = "horizontal" | "vertical" | "any";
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
type GroupSlot = {
  slotKey: string;
  area: string;
  orientation: SlotOrientation;
};
type GroupLayout = {
  key: string;
  title: string;
  variant: LayoutVariant;
  isExtra: boolean;
  slots: GroupSlot[];
};
type ExtraSpreadRow = {
  id: string;
  storageKey: string;
  variant: LayoutVariant;
};
type PhotoOrientation = "horizontal" | "vertical" | "square";
type GalleryRowItem = {
  photo: GalleryPhoto;
  globalIndex: number;
  width: number;
  height: number;
};
type SpreadVariantCard = {
  id: LayoutVariant;
  title: string;
};
type MobileSlide =
  | { key: string; kind: "layout"; layout: GroupLayout }
  | { key: string; kind: "print" }
  | { key: string; kind: "add" };
const EXTRA_LAYOUT_SCOPE_TYPE = "group_extra";
const GROUP_VARIANT_SCOPE_TYPE = "group_variant";
const FAVORITE_SCOPE_TYPE = "group_favorite";
const FAVORITE_META_LAYOUT_KEY = "__favorite_meta__";
const FAVORITE_META_SLOT_KEY = "meta";
const GROUP_DONE_SCOPE_TYPE = "group_done";
const GROUP_DONE_LAYOUT_KEY = "__group_done__";
const GROUP_DONE_SLOT_KEY = "done";
const GROUP_ORDER_SCOPE_TYPE = "group_order";
const EMPTY_LAYOUT_ORDER_KEY = "__empty_layout_order__";
const PRINT_20X30_SCOPE_TYPE = "group_print_20x30";
const GROUP_HISTORY_META_SCOPE_TYPE = "group_history_meta";
const GROUP_HISTORY_MAIN_SCOPE_TYPE = "group_history_main";
const GROUP_HISTORY_EXTRA_SCOPE_TYPE = "group_history_extra";
const GROUP_HISTORY_VARIANT_SCOPE_TYPE = "group_history_variant";
const GROUP_HISTORY_ORDER_SCOPE_TYPE = "group_history_order";
const GALLERY_GAP = 12;
const MIN_PHOTOS_PER_PAGE = 50;
const MAX_VISIBLE_PAGES = 20;
const MOBILE_TARGET_PHOTOS_PER_PAGE = 50;
const MOBILE_MIN_PHOTOS_PER_PAGE = 40;
const MOBILE_MAX_PHOTOS_PER_PAGE = 60;
const MOBILE_BREAKPOINT = 900;
const PERSONAL_BASE_SPREADS = 6;
const COVER_LAYOUT_KEY = "cover-layout";
const VIGNETTE_LAYOUT_KEY = "vignette-layout";
const COVER_DEFAULT_VARIANT: LayoutVariant = "cover-back-v";
const FIXED_LAYOUT_KEYS = [COVER_LAYOUT_KEY, VIGNETTE_LAYOUT_KEY] as const;
function isFixedLayoutKey(layoutKey: string) {
  return FIXED_LAYOUT_KEYS.includes(layoutKey as (typeof FIXED_LAYOUT_KEYS)[number]);
}
function createCoverSlots(variant: LayoutVariant): GroupSlot[] {
  if (variant === "cover-back-2h") {
    return [
      {
        slotKey: "cover-back-top",
        area: "1 / 1 / 4 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "cover-back-bottom",
        area: "4 / 1 / 7 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "cover-front",
        area: "1 / 7 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  return [
    {
      slotKey: "cover-back",
      area: "1 / 1 / 7 / 7",
      orientation: "vertical",
    },
    {
      slotKey: "cover-front",
      area: "1 / 7 / 7 / 13",
      orientation: "vertical",
    },
  ];
}
function createVignetteSlots(): GroupSlot[] {
  return [
    {
      slotKey: "vignette-main",
      area: "1 / 4 / 7 / 10",
      orientation: "vertical",
    },
  ];
}
function buildImageUrl(src: string) {
  return `/api/yandex-image?url=${encodeURIComponent(src)}`;
}
function FolderGlyph({
  active,
  filled = false,
}: {
  active: boolean;
  filled?: boolean;
}) {
  const stroke = active ? "rgba(255,255,255,0.98)" : "#d9ab4a";
  const fillTop = active ? "rgba(255,255,255,0.18)" : filled ? "#f0c75e" : "#e7bb52";
  const fillBody = active ? "rgba(255,255,255,0.12)" : filled ? "#d5a13a" : "#cc9733";
  const fillInner = active ? "rgba(255,255,255,0.18)" : "#f6d477";
  return (
    <svg width="76" height="58" viewBox="0 0 76 58" fill="none" aria-hidden="true">
      <path
        d="M7 18.5C7 14.91 9.91 12 13.5 12H28.5L34.5 17H62.5C66.09 17 69 19.91 69 23.5V25H7V18.5Z"
        fill={fillTop}
        stroke={stroke}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M7 24H69V43.5C69 47.09 66.09 50 62.5 50H13.5C9.91 50 7 47.09 7 43.5V24Z"
        fill={fillBody}
        stroke={stroke}
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {filled && (
        <>
          <path
            d="M18 21.5H56C58.49 21.5 60.5 23.51 60.5 26V29.5H13.5V26C13.5 23.51 15.51 21.5 18 21.5Z"
            fill={fillInner}
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M20 33H55"
            stroke={stroke}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}
function PlusGlyph() {
  return (
    <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
      <path
        d="M21 9V33M9 21H33"
        stroke="rgba(255,255,255,0.98)"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    </svg>
  );
}
function PrinterGlyph({ active }: { active: boolean }) {
  const stroke = active ? "#ffd24a" : "rgba(255,255,255,0.97)";
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <path
        d="M8 10V6.9C8 6.4 8.4 6 8.9 6H19.1C19.6 6 20 6.4 20 6.9V10"
        stroke={stroke}
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M6 10.4H22C23.38 10.4 24.5 11.52 24.5 12.9V17.2C24.5 18.58 23.38 19.7 22 19.7H20.2"
        stroke={stroke}
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.8 19.7H6C4.62 19.7 3.5 18.58 3.5 17.2V12.9C3.5 11.52 4.62 10.4 6 10.4"
        stroke={stroke}
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M7.3 15.7H20.7"
        stroke={stroke}
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <path
        d="M8.2 16.2L6.8 22H21.2L19.8 16.2"
        stroke={stroke}
        strokeWidth="1.55"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M10.5 18.9H17.5"
        stroke={stroke}
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <path
        d="M9.8 12.5H18.2"
        stroke={stroke}
        strokeWidth="1.55"
        strokeLinecap="round"
      />
      <circle cx="8" cy="13.2" r="0.95" fill={stroke} />
    </svg>
  );
}
function TrashGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 7H20" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M9 7V4.8C9 4.36 9.36 4 9.8 4H14.2C14.64 4 15 4.36 15 4.8V7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 10V18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M12 10V18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M16 10V18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M6.5 7L7.2 19.2C7.26 20.18 8.07 20.94 9.05 20.94H14.95C15.93 20.94 16.74 20.18 16.8 19.2L17.5 7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function getLayoutNumber(layoutKey: string) {
  const match = layoutKey.match(/group-layout-(\d+)/);
  return match ? Number(match[1]) : 0;
}
function uniqueStrings(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}
function arraysEqual(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  return a.every((item, index) => item === b[index]);
}
function getFolderDisplayName(path: string) {
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] || "Ребёнок";
}
function getCleanChildDisplayName(path: string) {
  return getFolderDisplayName(path).replace(/^\.\s+/, "").trim();
}
function normalizePublicLinkPart(value: string) {
  return String(value || "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^0-9a-zа-я]+/g, "");
}
const SPREAD_VARIANTS: SpreadVariantCard[] = [
  {
    id: "2h-1v",
    title: "2 горизонтальных слева и 1 вертикальная справа",
  },
  {
    id: "2v",
    title: "2 вертикальных крупно",
  },
  {
    id: "3v-1h",
    title: "2 вертикальных сверху, горизонтальная снизу и 1 вертикальная справа",
  },
];
const PERSONAL_SPREAD_VARIANT_CYCLE: LayoutVariant[] = ["2h-1v", "2v", "3v-1h"];
function getFractionalSpreadVariants(quarterCount: number): SpreadVariantCard[] {
  if (quarterCount === 1) {
    return [
      {
        id: "grid-4h",
        title: "",
      },
      {
        id: "q1-2v",
        title: "",
      },
    ];
  }
  if (quarterCount === 2) {
    return [
      {
        id: "grid-4h",
        title: "",
      },
      {
        id: "q2-1v-full",
        title: "",
      },
      {
        id: "q2-1h-top-2v-bottom",
        title: "",
      },
    ];
  }
  if (quarterCount === 3) {
    return [
      {
        id: "grid-4h",
        title: "",
      },
      {
        id: "q3-1v-right-1h-left-bottom",
        title: "",
      },
      {
        id: "q3-2h-2v-left-bottom",
        title: "",
      },
      {
        id: "q3-3v",
        title: "",
      },
    ];
  }
  return SPREAD_VARIANTS;
}
function normalizeLayoutVariant(
  value: string | null | undefined
): LayoutVariant {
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
  return "grid-4h";
}
function createQuarterSlots(quarterCount: number): GroupSlot[] {
  if (quarterCount <= 0) return [];
  if (quarterCount === 1) {
    return [
      {
        slotKey: "slot-4",
        area: "4 / 7 / 7 / 13",
        orientation: "horizontal",
      },
    ];
  }
  if (quarterCount === 2) {
    return [
      {
        slotKey: "slot-2",
        area: "1 / 7 / 4 / 13",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-4",
        area: "4 / 7 / 7 / 13",
        orientation: "horizontal",
      },
    ];
  }
  if (quarterCount === 3) {
    return [
      {
        slotKey: "slot-2",
        area: "1 / 7 / 4 / 13",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-3",
        area: "4 / 1 / 7 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-4",
        area: "4 / 7 / 7 / 13",
        orientation: "horizontal",
      },
    ];
  }
  return [
    {
      slotKey: "slot-1",
      area: "1 / 1 / 4 / 7",
      orientation: "horizontal",
    },
    {
      slotKey: "slot-2",
      area: "1 / 7 / 4 / 13",
      orientation: "horizontal",
    },
    {
      slotKey: "slot-3",
      area: "4 / 1 / 7 / 7",
      orientation: "horizontal",
    },
    {
      slotKey: "slot-4",
      area: "4 / 7 / 7 / 13",
      orientation: "horizontal",
    },
  ];
}
function createExtraVariantSlots(variant: LayoutVariant): GroupSlot[] {
  if (variant === "q1-1v") {
    return [
      {
        slotKey: "slot-1",
        area: "3 / 9 / 7 / 11",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "q1-2v") {
    return [
      {
        slotKey: "slot-1",
        area: "4 / 7 / 7 / 10",
        orientation: "vertical",
      },
      {
        slotKey: "slot-2",
        area: "4 / 10 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "q2-1v-full") {
    return [
      {
        slotKey: "slot-1",
        area: "1 / 7 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "q2-2v") {
    return [
      {
        slotKey: "slot-1",
        area: "1 / 7 / 7 / 10",
        orientation: "vertical",
      },
      {
        slotKey: "slot-2",
        area: "1 / 10 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "q2-1h-top-2v-bottom") {
    return [
      {
        slotKey: "slot-1",
        area: "1 / 7 / 4 / 13",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-2",
        area: "4 / 7 / 7 / 10",
        orientation: "vertical",
      },
      {
        slotKey: "slot-3",
        area: "4 / 10 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "q3-1v-right-1h-left-bottom") {
    return [
      {
        slotKey: "slot-1",
        area: "4 / 1 / 7 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-2",
        area: "1 / 7 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "q3-2h-2v-left-bottom") {
    return [
      {
        slotKey: "slot-1",
        area: "4 / 1 / 7 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-2",
        area: "1 / 7 / 4 / 13",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-3",
        area: "4 / 7 / 7 / 10",
        orientation: "vertical",
      },
      {
        slotKey: "slot-4",
        area: "4 / 10 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "q3-3v") {
    return [
      {
        slotKey: "slot-1",
        area: "4 / 1 / 7 / 4",
        orientation: "vertical",
      },
      {
        slotKey: "slot-2",
        area: "4 / 4 / 7 / 7",
        orientation: "vertical",
      },
      {
        slotKey: "slot-3",
        area: "1 / 7 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "2h-1v") {
    return [
      {
        slotKey: "slot-1",
        area: "1 / 1 / 4 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-2",
        area: "4 / 1 / 7 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-3",
        area: "1 / 7 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "3v-1h") {
    return [
      {
        slotKey: "slot-1",
        area: "1 / 1 / 4 / 4",
        orientation: "vertical",
      },
      {
        slotKey: "slot-2",
        area: "1 / 4 / 4 / 7",
        orientation: "vertical",
      },
      {
        slotKey: "slot-3",
        area: "4 / 1 / 7 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-4",
        area: "1 / 7 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "2v") {
    return [
      {
        slotKey: "slot-1",
        area: "1 / 1 / 7 / 7",
        orientation: "vertical",
      },
      {
        slotKey: "slot-2",
        area: "1 / 7 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  if (variant === "1h-full") {
    return [
      {
        slotKey: "slot-1",
        area: "1 / 1 / 7 / 13",
        orientation: "horizontal",
      },
    ];
  }
  if (variant === "2h-4v") {
    return [
      {
        slotKey: "slot-1",
        area: "1 / 1 / 4 / 4",
        orientation: "vertical",
      },
      {
        slotKey: "slot-2",
        area: "1 / 4 / 4 / 7",
        orientation: "vertical",
      },
      {
        slotKey: "slot-3",
        area: "4 / 1 / 7 / 7",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-4",
        area: "1 / 7 / 4 / 13",
        orientation: "horizontal",
      },
      {
        slotKey: "slot-5",
        area: "4 / 7 / 7 / 10",
        orientation: "vertical",
      },
      {
        slotKey: "slot-6",
        area: "4 / 10 / 7 / 13",
        orientation: "vertical",
      },
    ];
  }
  return createQuarterSlots(4);
}
function buildBaseGroupLayouts(groupSpreads: number): GroupLayout[] {
  const safeValue = Math.max(0, Number(groupSpreads) || 0);
  const fullCount = Math.floor(safeValue);
  const fraction = safeValue - fullCount;
  const quarterCount = Math.round(fraction * 4);
  const layouts: GroupLayout[] = [];
  if (quarterCount > 0) {
    layouts.push({
      key: "group-layout-1",
      title: "1-й разворот",
      variant: "grid-4h",
      isExtra: false,
      slots: createQuarterSlots(quarterCount),
    });
  }
  for (let i = 0; i < fullCount; i += 1) {
    layouts.push({
      key: `group-layout-${layouts.length + 1}`,
      title: `${layouts.length + 1}-й разворот`,
      variant: "2h-1v",
      isExtra: false,
      slots: createExtraVariantSlots("2h-1v"),
    });
  }
  return layouts;
}
function buildGroupLayouts(
  groupSpreads: number,
  extraVariants: LayoutVariant[],
  variantOverrides: Record<string, LayoutVariant> = {}
): GroupLayout[] {
  const coverVariant =
    variantOverrides[COVER_LAYOUT_KEY] === "cover-back-2h"
      ? "cover-back-2h"
      : COVER_DEFAULT_VARIANT;
  const fixedLayouts: GroupLayout[] = [
    {
      key: COVER_LAYOUT_KEY,
      title: "Обложка и задняя обложка",
      variant: coverVariant,
      isExtra: false,
      slots: createCoverSlots(coverVariant),
    },
    {
      key: VIGNETTE_LAYOUT_KEY,
      title: "Виньетка",
      variant: "vignette",
      isExtra: false,
      slots: createVignetteSlots(),
    },
  ];
  const baseLayouts = buildBaseGroupLayouts(groupSpreads).map((layout) => {
    const overrideVariant = variantOverrides[layout.key];
    if (!overrideVariant || overrideVariant === layout.variant) {
      return layout;
    }
    return {
      ...layout,
      variant: overrideVariant,
      slots: createExtraVariantSlots(overrideVariant),
    };
  });
  const nextLayouts = [...fixedLayouts, ...baseLayouts];
  for (const variant of extraVariants) {
    const spreadIndex =
      baseLayouts.length +
      nextLayouts.filter((item) => item.isExtra).length +
      1;
    nextLayouts.push({
      key: `group-layout-${spreadIndex}`,
      title: `${spreadIndex}-й разворот`,
      variant,
      isExtra: true,
      slots: createExtraVariantSlots(variant),
    });
  }
  return nextLayouts;
}
function sortExtraSpreadRows(rows: ExtraSpreadRow[]) {
  function getStamp(value: string) {
    const match = value.match(/extra-layout-(\d+)/);
    return match ? Number(match[1]) : 0;
  }
  return [...rows].sort((a, b) => {
    const aStamp = getStamp(a.storageKey);
    const bStamp = getStamp(b.storageKey);
    if (aStamp !== bStamp) return aStamp - bStamp;
    return a.storageKey.localeCompare(b.storageKey);
  });
}
function extractFileNameFromLegacyValue(value: string) {
  if (!value) return "";
  try {
    const decoded = decodeURIComponent(value);
    const match = decoded.match(
      /([^/?#]+\.(?:jpg|jpeg|png|webp|heic|bmp|gif))/i
    );
    return match ? match[1] : "";
  } catch {
    const match = value.match(/([^/?#]+\.(?:jpg|jpeg|png|webp|heic|bmp|gif))/i);
    return match ? match[1] : "";
  }
}
function getSelectionKey(layoutKey: string, slotKey: string) {
  return `${layoutKey}__${slotKey}`;
}
function getVisiblePageItems(
  totalPages: number,
  currentPage: number
): Array<number | string> {
  if (totalPages <= MAX_VISIBLE_PAGES) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }
  const items: Array<number | string> = [1];
  if (currentPage > 3) {
    items.push("left-dots");
  }
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  for (let page = start; page <= end; page += 1) {
    items.push(page);
  }
  if (currentPage < totalPages - 2) {
    items.push("right-dots");
  }
  items.push(totalPages);
  return items;
}
function getFallbackPhotoRatio(
  photoKey: string,
  photoRatios: Record<string, number>,
  photoOrientations: Record<string, PhotoOrientation>
) {
  const savedRatio = photoRatios[photoKey];
  if (savedRatio && Number.isFinite(savedRatio) && savedRatio > 0) {
    return savedRatio;
  }
  const orientation = photoOrientations[photoKey] || "vertical";
  if (orientation === "horizontal") return 1.45;
  if (orientation === "square") return 1;
  return 0.75;
}
function buildJustifiedRows(
  items: Array<{ photo: GalleryPhoto; globalIndex: number }>,
  containerWidth: number,
  photoRatios: Record<string, number>,
  photoOrientations: Record<string, PhotoOrientation>
): GalleryRowItem[][] {
  if (items.length === 0) return [];
  const safeWidth = Math.max(containerWidth, 320);
  const targetHeight =
    safeWidth < 700 ? 150 : safeWidth < 1100 ? 190 : safeWidth < 1600 ? 240 : 280;
  const minItemsPerRow = safeWidth < 700 ? 2 : safeWidth < 1100 ? 3 : 4;
  const rows: GalleryRowItem[][] = [];
  let current: Array<{ photo: GalleryPhoto; globalIndex: number; ratio: number }> =
    [];
  let ratioSum = 0;
  function pushRow(isLastRow = false) {
    if (current.length === 0) return;
    let rowHeight = targetHeight;
    const totalGap = GALLERY_GAP * Math.max(0, current.length - 1);
    if (!isLastRow) {
      rowHeight = (safeWidth - totalGap) / Math.max(ratioSum, 0.01);
      rowHeight = Math.max(130, Math.min(320, rowHeight));
    }
    rows.push(
      current.map((item) => ({
        photo: item.photo,
        globalIndex: item.globalIndex,
        width: Math.max(92, item.ratio * rowHeight),
        height: rowHeight,
      }))
    );
    current = [];
    ratioSum = 0;
  }
  for (const item of items) {
    const ratio = getFallbackPhotoRatio(
      item.photo.photoKey,
      photoRatios,
      photoOrientations
    );
    current.push({
      photo: item.photo,
      globalIndex: item.globalIndex,
      ratio,
    });
    ratioSum += ratio;
    const estimatedWidth =
      ratioSum * targetHeight + GALLERY_GAP * Math.max(0, current.length - 1);
    if (current.length >= minItemsPerRow && estimatedWidth >= safeWidth) {
      pushRow(false);
    }
  }
  pushRow(true);
  return rows;
}
function paginateRowsByTarget(
  rows: GalleryRowItem[][],
  minPhotosPerPage: number
): GalleryRowItem[][][] {
  if (rows.length === 0) return [];
  const pages: GalleryRowItem[][][] = [];
  let currentPageRows: GalleryRowItem[][] = [];
  let currentPhotosCount = 0;
  rows.forEach((row, index) => {
    currentPageRows.push(row);
    currentPhotosCount += row.length;
    const isLastRow = index === rows.length - 1;
    if (!isLastRow && currentPhotosCount < minPhotosPerPage) {
      return;
    }
    pages.push(currentPageRows);
    currentPageRows = [];
    currentPhotosCount = 0;
  });
  if (currentPageRows.length > 0) {
    pages.push(currentPageRows);
  }
  return pages;
}
function buildPagedGalleryRows(
  rows: GalleryRowItem[][]
): GalleryRowItem[][][] {
  if (rows.length === 0) return [];
  let targetPhotosPerPage = MIN_PHOTOS_PER_PAGE;
  let pages = paginateRowsByTarget(rows, targetPhotosPerPage);
  while (pages.length > MAX_VISIBLE_PAGES) {
    targetPhotosPerPage += 25;
    pages = paginateRowsByTarget(rows, targetPhotosPerPage);
    if (targetPhotosPerPage > rows.length * 10) {
      break;
    }
  }
  return pages;
}
export default function PersonalProjectPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = String(params.slug || "");
  const folderPath = (searchParams.get("folder") || "").trim();
  const childDisplayName = folderPath ? getCleanChildDisplayName(folderPath) : "";
  const activeScopeKey = folderPath || "main";
  const [loading, setLoading] = useState(true);
  const [loadingFolders, setLoadingFolders] = useState(false);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [foldersErrorText, setFoldersErrorText] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingFavorites, setSavingFavorites] = useState(false);
  const [savingSelectionDone, setSavingSelectionDone] = useState(false);
  const [addingSpread, setAddingSpread] = useState(false);
  const [project, setProject] = useState<ProjectItem | null>(null);
  const [folders, setFolders] = useState<FolderItem[]>([]);
  const [folderDoneMap, setFolderDoneMap] = useState<Record<string, boolean>>({});
  const [copiedFolderPath, setCopiedFolderPath] = useState("");
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [photosError, setPhotosError] = useState("");
  const [accessErrorText, setAccessErrorText] = useState("");
  const [activeSlot, setActiveSlot] = useState<ActiveSlot>(null);
  const [selections, setSelections] = useState<Record<string, SelectionRow>>({});
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [layoutViewerKey, setLayoutViewerKey] = useState<string | null>(null);
  const [isMobileViewport, setIsMobileViewport] = useState(false);
  const [mobileLayoutIndex, setMobileLayoutIndex] = useState(0);
  const [isMobileLayoutsCollapsed, setIsMobileLayoutsCollapsed] = useState(false);
  const [hoveredLayoutKey, setHoveredLayoutKey] = useState<string | null>(null);
  const [layoutPlusHoverKey, setLayoutPlusHoverKey] = useState<string | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [extraSpreadRows, setExtraSpreadRows] = useState<ExtraSpreadRow[]>([]);
  const [layoutVariantRows, setLayoutVariantRows] = useState<Record<string, LayoutVariant>>({});
  const [isSpreadPickerOpen, setIsSpreadPickerOpen] = useState(false);
  const [layoutVariantTargetKey, setLayoutVariantTargetKey] = useState<string | null>(null);
  const [groupSelectionDone, setGroupSelectionDone] = useState(false);
  const [showUsedOnly, setShowUsedOnly] = useState(false);
  const [showHorizontalOnly, setShowHorizontalOnly] = useState(false);
  const [showVerticalOnly, setShowVerticalOnly] = useState(false);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [showPrintOnly, setShowPrintOnly] = useState(false);
  const [hoveredVariantId, setHoveredVariantId] = useState<LayoutVariant | null>(null);
  const [isLayoutsDragging, setIsLayoutsDragging] = useState(false);
  const [layoutOrderKeys, setLayoutOrderKeys] = useState<string[]>([]);
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);
  const [reorderDraftKeys, setReorderDraftKeys] = useState<string[]>([]);
  const [draggedLayoutKey, setDraggedLayoutKey] = useState<string | null>(null);
  const [pendingFocusLayoutKey, setPendingFocusLayoutKey] = useState<string | null>(null);
  const [touchDragState, setTouchDragState] = useState<TouchDragState>(null);
  const [photoOrientations, setPhotoOrientations] = useState<
    Record<string, PhotoOrientation>
  >({});
  const [photoRatios, setPhotoRatios] = useState<Record<string, number>>({});
  const [hoveredPhotoKey, setHoveredPhotoKey] = useState<string | null>(null);
  const [printSelections, setPrintSelections] = useState<Record<string, PrintSelectionGroup>>({});
  const [hoveredPrintPhotoKey, setHoveredPrintPhotoKey] = useState<string | null>(null);
  const [isPrintFolderHovered, setIsPrintFolderHovered] = useState(false);
  const [isPrintFolderOpen, setIsPrintFolderOpen] = useState(false);
  const [draggedPhotoKey, setDraggedPhotoKey] = useState<string | null>(null);
  const [dragOverSlotKey, setDragOverSlotKey] = useState<string | null>(null);
  const [isPrintFolderDragOver, setIsPrintFolderDragOver] = useState(false);
  const [galleryWidth, setGalleryWidth] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [layoutsOverflow, setLayoutsOverflow] = useState(false);
  const [runningAutoArrange, setRunningAutoArrange] = useState(false);
  const [clearingLayouts, setClearingLayouts] = useState(false);
  const layoutsScrollRef = useRef<HTMLDivElement | null>(null);
  const mobileLayoutsScrollRef = useRef<HTMLDivElement | null>(null);
  const mobilePageCarouselRef = useRef<HTMLDivElement | null>(null);
  const layoutCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const galleryWrapRef = useRef<HTMLDivElement | null>(null);
  const stickySectionRef = useRef<HTMLDivElement | null>(null);
  const initialGroupSpreadsRef = useRef<number | null>(null);
  const initialLayoutCountRef = useRef<number>(0);
  const dragPreviewRef = useRef<HTMLDivElement | null>(null);
  const reorderDragPreviewRef = useRef<HTMLDivElement | null>(null);
  const emptyReorderDragImageRef = useRef<HTMLImageElement | null>(null);
  const reorderLastSwapAtRef = useRef(0);
  const favoriteSeedIdsRef = useRef<string[]>([]);
  const favoritesLoadedRef = useRef(false);
  const viewerTouchStartXRef = useRef<number | null>(null);
  const layoutViewerTouchStartXRef = useRef<number | null>(null);
  const touchDragHoldTimerRef = useRef<number | null>(null);
  const touchDragStartXRef = useRef(0);
  const touchDragStartYRef = useRef(0);
  const touchDragStartedRef = useRef(false);
  const suppressPhotoOpenRef = useRef(false);
  const layoutScrollPointerDownRef = useRef(false);
  const layoutScrollDidMoveRef = useRef(false);
  const layoutScrollStartXRef = useRef(0);
  const layoutScrollStartLeftRef = useRef(0);
  const suppressLayoutClickRef = useRef(false);
  const currentPageRef = useRef(1);
  const layouts = useMemo(
    () =>
      buildGroupLayouts(
        folderPath ? PERSONAL_BASE_SPREADS : 0,
        extraSpreadRows.map((item) => item.variant),
        layoutVariantRows
      ),
    [folderPath, extraSpreadRows, layoutVariantRows]
  );
  const orderedLayouts = useMemo(() => {
    const map = new Map(layouts.map((layout) => [layout.key, layout]));
    const hasSavedCustomOrder = layoutOrderKeys.length > 0;
    const orderedKeys = [
      ...FIXED_LAYOUT_KEYS.filter((key) => map.has(key)),
      ...layoutOrderKeys.filter((key) => map.has(key) && !isFixedLayoutKey(key)),
      ...layouts
        .filter((layout) => !isFixedLayoutKey(layout.key))
        .map((layout) => layout.key)
        .filter((key) => {
          if (layoutOrderKeys.includes(key)) return false;
          if (!hasSavedCustomOrder) return true;
          return Boolean(map.get(key)?.isExtra);
        }),
    ];
    let spreadNumber = 1;
    return orderedKeys
      .map((key) => {
        const layout = map.get(key);
        if (!layout) return null;
        if (key === COVER_LAYOUT_KEY) {
          return {
            ...layout,
            title: "Обложка и задняя обложка",
          };
        }
        if (key === VIGNETTE_LAYOUT_KEY) {
          return {
            ...layout,
            title: "Виньетка",
          };
        }
        const next = {
          ...layout,
          title: `${spreadNumber}-й разворот`,
        };
        spreadNumber += 1;
        return next;
      })
      .filter((layout): layout is GroupLayout => Boolean(layout));
  }, [layouts, layoutOrderKeys]);
  const reorderableLayouts = useMemo(
    () => orderedLayouts.filter((layout) => !isFixedLayoutKey(layout.key)),
    [orderedLayouts]
  );
  const reorderModalLayouts = useMemo(() => {
    const map = new Map(reorderableLayouts.map((layout) => [layout.key, layout]));
    const sourceKeys = reorderDraftKeys.length
      ? reorderDraftKeys
      : reorderableLayouts.map((layout) => layout.key);
    return sourceKeys
      .map((key, index) => {
        const layout = map.get(key);
        if (!layout) return null;
        return {
          ...layout,
          title: `${index + 1}-й разворот`,
        };
      })
      .filter((layout): layout is GroupLayout => Boolean(layout));
  }, [reorderableLayouts, reorderDraftKeys]);
  const mobileSlides = useMemo<MobileSlide[]>(() => {
    const items: MobileSlide[] = [];
    orderedLayouts.forEach((layout) => {
      items.push({ key: layout.key, kind: "layout", layout });
      if (layout.key === VIGNETTE_LAYOUT_KEY) {
        items.push({ key: "__print__", kind: "print" });
      }
    });
    items.push({ key: "__add__", kind: "add" });
    return items;
  }, [orderedLayouts]);
  const activeCoverVariant =
    layoutVariantRows[COVER_LAYOUT_KEY] === "cover-back-2h"
      ? "cover-back-2h"
      : COVER_DEFAULT_VARIANT;
  function isAutoArrangeManagedSelection(layoutKey: string, slotKey: string) {
    if (layoutKey === COVER_LAYOUT_KEY) {
      return slotKey !== "cover-front";
    }
    if (layoutKey === VIGNETTE_LAYOUT_KEY) {
      return false;
    }
    return !isFixedLayoutKey(layoutKey);
  }
  function getBackCoverSlotsForAutoArrange() {
    return createCoverSlots(activeCoverVariant).filter((slot) => slot.slotKey !== "cover-front");
  }
  const photosByKey = useMemo(() => {
    const map = new Map<string, GalleryPhoto>();
    for (const photo of photos) {
      map.set(photo.photoKey, photo);
    }
    return map;
  }, [photos]);
  const photosByName = useMemo(() => {
    const map = new Map<string, GalleryPhoto[]>();
    for (const photo of photos) {
      const current = map.get(photo.name) || [];
      current.push(photo);
      map.set(photo.name, current);
    }
    return map;
  }, [photos]);
  const sortedFolders = useMemo(() => {
    return [...folders].sort((a, b) => {
      const rawA = getFolderDisplayName(a.path || a.name || "").trim();
      const rawB = getFolderDisplayName(b.path || b.name || "").trim();
      const aPriority = /^\.\s*/.test(rawA) ? 0 : 1;
      const bPriority = /^\.\s*/.test(rawB) ? 0 : 1;
      if (aPriority !== bPriority) {
        return aPriority - bPriority;
      }
      const cleanA = getCleanChildDisplayName(a.path || a.name || "");
      const cleanB = getCleanChildDisplayName(b.path || b.name || "");
      return cleanA.localeCompare(cleanB, "ru", { sensitivity: "base" });
    });
  }, [folders]);
  function getAdjacentLayoutViewerKey(
    sourceKey: string | null,
    direction: "left" | "right"
  ) {
    if (!sourceKey) return null;
    const sourceIndex = orderedLayouts.findIndex((item) => item.key === sourceKey);
    if (sourceIndex < 0) return null;
    const step = direction === "left" ? -1 : 1;
    let index = sourceIndex + step;
    while (index >= 0 && index < orderedLayouts.length) {
      const candidate = orderedLayouts[index];
      if (candidate && candidate.key !== VIGNETTE_LAYOUT_KEY) {
        return candidate.key;
      }
      index += step;
    }
    return null;
  }
  const prevLayoutViewerKey = getAdjacentLayoutViewerKey(layoutViewerKey, "left");
  const nextLayoutViewerKey = getAdjacentLayoutViewerKey(layoutViewerKey, "right");
  function getInitialQuarterCount() {
    const safeValue = Math.max(0, Number(initialGroupSpreadsRef.current) || 0);
    const fullCount = Math.floor(safeValue);
    return Math.round((safeValue - fullCount) * 4);
  }
  function isFractionalFirstLayout(layout: GroupLayout) {
    return layout.key === "group-layout-1" && !layout.isExtra && getInitialQuarterCount() > 0;
  }
  function getAvailableVariantCardsForLayout(layout: GroupLayout): SpreadVariantCard[] {
    if (isFractionalFirstLayout(layout)) {
      return getFractionalSpreadVariants(getInitialQuarterCount());
    }
    return SPREAD_VARIANTS;
  }
  function getNextPersonalSpreadVariant(currentVariant: LayoutVariant) {
    const currentIndex = PERSONAL_SPREAD_VARIANT_CYCLE.indexOf(currentVariant);
    if (currentIndex === -1) {
      return PERSONAL_SPREAD_VARIANT_CYCLE[0];
    }
    return PERSONAL_SPREAD_VARIANT_CYCLE[(currentIndex + 1) % PERSONAL_SPREAD_VARIANT_CYCLE.length];
  }
  function isGoldPosition(index: number) {
    return index >= FIXED_LAYOUT_KEYS.length + Math.max(0, initialLayoutCountRef.current || 0);
  }
  function isReorderGoldPosition(index: number) {
    return index >= Math.max(0, initialLayoutCountRef.current || 0);
  }
  function getSlotByKey(layoutKey: string, slotKey: string) {
    const layout = layouts.find((item) => item.key === layoutKey);
    return layout?.slots.find((item) => item.slotKey === slotKey) || null;
  }
  function getPhotoOrientation(photo: GalleryPhoto): PhotoOrientation {
    return (
      photoOrientations[photo.photoKey] ||
      (getFallbackPhotoRatio(
        photo.photoKey,
        photoRatios,
        photoOrientations
      ) >= 1
        ? "horizontal"
        : "vertical")
    );
  }
  function getPhotoUsage(photoKey: string) {
    for (const item of Object.values(selections)) {
      const resolved = resolvePhotoFromSelection(item);
      const stableKey = resolved?.photoKey || item.photo_full_src || item.photo_src;
      if (stableKey === photoKey) {
        return {
          layoutKey: item.layout_key,
          slotKey: item.slot_key,
        };
      }
    }
    return null;
  }
  function isPhotoInPrintFolder(photoKey: string) {
    return (printSelections[photoKey]?.rows.length || 0) > 0;
  }
  function getPrintSelectionKey(row: SelectionRow) {
    return row.photo_full_src || row.photo_src || row.layout_key || row.id;
  }
  function getPrintPhotoCount(photoKey: string) {
    return printSelections[photoKey]?.rows.length || 0;
  }
  function formatPrintUnits(count: number) {
    return `${count} шт`;
  }
  function scrollToGallery() {
    if (typeof window === "undefined" || !galleryWrapRef.current) return;
    if (isMobileViewport) {
      galleryWrapRef.current.scrollTo({
        top: 0,
        behavior: "smooth",
      });
      return;
    }
    const stickyHeight = stickySectionRef.current?.offsetHeight || 0;
    const offset = stickyHeight + 18;
    const nextTop =
      galleryWrapRef.current.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({
      top: Math.max(0, nextTop),
      behavior: "smooth",
    });
  }
  function canPlacePhotoInSlot(
    photo: GalleryPhoto,
    layoutKey: string,
    slotKey: string
  ) {
    const slot = getSlotByKey(layoutKey, slotKey);
    if (!slot) {
      return {
        allowed: false,
        reason: "Слот не найден",
      };
    }
    const orientation = getPhotoOrientation(photo);
    if (slot.orientation === "horizontal" && orientation === "vertical") {
      return {
        allowed: false,
        reason: "В горизонтальный слот нельзя вставить вертикальное фото",
      };
    }
    if (slot.orientation === "vertical" && orientation === "horizontal") {
      return {
        allowed: false,
        reason: "В вертикальный слот нельзя вставить горизонтальное фото",
      };
    }
    const usage = getPhotoUsage(photo.photoKey);
    if (usage && (usage.layoutKey !== layoutKey || usage.slotKey !== slotKey)) {
      return {
        allowed: false,
        reason: "Одно и то же фото нельзя использовать дважды",
      };
    }
    return {
      allowed: true,
      reason: "",
    };
  }
  function resolvePhotoFromSelection(selection?: SelectionRow | null) {
    if (!selection) return null;
    const byStoredFull = selection.photo_full_src
      ? photosByKey.get(selection.photo_full_src)
      : null;
    if (byStoredFull) return byStoredFull;
    const byStoredSrc = selection.photo_src
      ? photosByKey.get(selection.photo_src)
      : null;
    if (byStoredSrc) return byStoredSrc;
    if (selection.photo_name) {
      const byName = photosByName.get(selection.photo_name);
      if (byName?.length) return byName[0];
    }
    return null;
  }
  function resolveLegacyFavoriteToPhotoKey(value: string) {
    if (!value) return null;
    if (photosByKey.has(value)) {
      return value;
    }
    const extractedName = extractFileNameFromLegacyValue(value);
    if (!extractedName) return null;
    const matchByName = photosByName.get(extractedName);
    if (!matchByName?.length) return null;
    return matchByName[0].photoKey;
  }
  function handlePhotoLoad(
    photoKey: string,
    event: React.SyntheticEvent<HTMLImageElement>
  ) {
    const img = event.currentTarget;
    const nextOrientation: PhotoOrientation =
      img.naturalWidth > img.naturalHeight
        ? "horizontal"
        : img.naturalWidth < img.naturalHeight
        ? "vertical"
        : "square";
    const nextRatio =
      img.naturalWidth > 0 && img.naturalHeight > 0
        ? img.naturalWidth / img.naturalHeight
        : nextOrientation === "horizontal"
        ? 1.45
        : nextOrientation === "square"
        ? 1
        : 0.75;
    setPhotoOrientations((prev) => {
      if (prev[photoKey] === nextOrientation) return prev;
      return {
        ...prev,
        [photoKey]: nextOrientation,
      };
    });
    setPhotoRatios((prev) => {
      if (prev[photoKey] === nextRatio) return prev;
      return {
        ...prev,
        [photoKey]: nextRatio,
      };
    });
  }
  function getDragSlotKey(layoutKey: string, slotKey: string) {
    return `${layoutKey}__${slotKey}`;
  }
  function clearTouchDragHoldTimer() {
    if (touchDragHoldTimerRef.current !== null) {
      window.clearTimeout(touchDragHoldTimerRef.current);
      touchDragHoldTimerRef.current = null;
    }
  }
  function clearTouchDragState() {
    clearTouchDragHoldTimer();
    touchDragStartedRef.current = false;
    setTouchDragState(null);
    setDraggedPhotoKey(null);
    setDragOverSlotKey(null);
    setIsPrintFolderDragOver(false);
  }
  function updateTouchDragTarget(photo: GalleryPhoto, clientX: number, clientY: number) {
    const target = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    const slotElement = target?.closest("[data-drop-slot-key='true']") as HTMLElement | null;
    const printElement = target?.closest("[data-print-drop-zone='true']") as HTMLElement | null;
    let nextSlotKey: string | null = null;
    let nextPrintDrag = false;
    if (slotElement) {
      const layoutKey = slotElement.dataset.layoutKey || "";
      const slotKey = slotElement.dataset.slotKey || "";
      const check = canPlacePhotoInSlot(photo, layoutKey, slotKey);
      if (check.allowed) {
        nextSlotKey = getDragSlotKey(layoutKey, slotKey);
      }
    } else if (printElement) {
      nextPrintDrag = true;
    }
    setDragOverSlotKey(nextSlotKey);
    setIsPrintFolderDragOver(nextPrintDrag);
  }
  function handlePhotoTouchStart(
    event: React.TouchEvent<HTMLDivElement>,
    photo: GalleryPhoto
  ) {
    const target = event.target as HTMLElement | null;
    if (target?.closest("button")) return;
    const touch = event.touches[0];
    if (!touch) return;
    clearTouchDragHoldTimer();
    touchDragStartedRef.current = false;
    touchDragStartXRef.current = touch.clientX;
    touchDragStartYRef.current = touch.clientY;
    const rect = event.currentTarget.getBoundingClientRect();
    touchDragHoldTimerRef.current = window.setTimeout(() => {
      touchDragStartedRef.current = true;
      try {
        window.navigator.vibrate?.(8);
      } catch {}
      setDraggedPhotoKey(photo.photoKey);
      setTouchDragState({
        photo,
        x: touch.clientX,
        y: touch.clientY,
        width: rect.width,
        height: rect.height,
      });
      updateTouchDragTarget(photo, touch.clientX, touch.clientY);
    }, 260);
  }
  function handlePhotoTouchMove(
    event: React.TouchEvent<HTMLDivElement>,
    photo: GalleryPhoto
  ) {
    const touch = event.touches[0];
    if (!touch) return;
    if (!touchDragStartedRef.current) {
      const deltaX = touch.clientX - touchDragStartXRef.current;
      const deltaY = touch.clientY - touchDragStartYRef.current;
      if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
        clearTouchDragHoldTimer();
      }
      return;
    }
    event.preventDefault();
    setTouchDragState((prev) =>
      prev
        ? {
            ...prev,
            x: touch.clientX,
            y: touch.clientY,
          }
        : prev
    );
    updateTouchDragTarget(photo, touch.clientX, touch.clientY);
  }
  async function completeTouchDrag(clientX: number, clientY: number) {
    const activeDrag = touchDragState;
    if (!activeDrag) {
      clearTouchDragState();
      return;
    }
    const target = document.elementFromPoint(clientX, clientY) as HTMLElement | null;
    const slotElement = target?.closest("[data-drop-slot-key='true']") as HTMLElement | null;
    const printElement = target?.closest("[data-print-drop-zone='true']") as HTMLElement | null;
    if (slotElement) {
      const layoutKey = slotElement.dataset.layoutKey || "";
      const slotKey = slotElement.dataset.slotKey || "";
      const saved = await savePhotoToSlot(activeDrag.photo, layoutKey, slotKey);
      if (saved) {
        setActiveSlot(null);
      }
    } else if (printElement) {
      await addPhotoToPrintFolder(activeDrag.photo);
    }
    suppressPhotoOpenRef.current = true;
    window.setTimeout(() => {
      suppressPhotoOpenRef.current = false;
    }, 0);
    clearTouchDragState();
  }
  function handlePhotoTouchEnd(event: React.TouchEvent<HTMLDivElement>) {
    const touch = event.changedTouches[0];
    const wasDragging = touchDragStartedRef.current;
    clearTouchDragHoldTimer();
    if (wasDragging && touch) {
      event.preventDefault();
      void completeTouchDrag(touch.clientX, touch.clientY);
      return;
    }
    touchDragStartedRef.current = false;
  }
  function handlePhotoTouchCancel() {
    clearTouchDragState();
  }
  function handlePhotoDragStart(
    event: React.DragEvent<HTMLDivElement>,
    photo: GalleryPhoto
  ) {
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", photo.photoKey);
    if (!emptyReorderDragImageRef.current) {
      const img = new Image();
      img.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
      emptyReorderDragImageRef.current = img;
    }
    event.dataTransfer.setDragImage(emptyReorderDragImageRef.current, 0, 0);
    setDraggedPhotoKey(photo.photoKey);
  }
  function handlePhotoDragEnd() {
    setDraggedPhotoKey(null);
    setDragOverSlotKey(null);
    if (dragPreviewRef.current) {
      dragPreviewRef.current.remove();
      dragPreviewRef.current = null;
    }
  }
  function handleSlotDragOver(
    event: React.DragEvent<HTMLDivElement>,
    layoutKey: string,
    slotKey: string
  ) {
    if (!draggedPhotoKey) return;
    const photo = photosByKey.get(draggedPhotoKey);
    if (!photo) return;
    const check = canPlacePhotoInSlot(photo, layoutKey, slotKey);
    if (!check.allowed) return;
    event.preventDefault();
    setDragOverSlotKey(getDragSlotKey(layoutKey, slotKey));
  }
  function handleSlotDragLeave(layoutKey: string, slotKey: string) {
    const currentKey = getDragSlotKey(layoutKey, slotKey);
    setDragOverSlotKey((prev) => (prev === currentKey ? null : prev));
  }
  async function handleSlotDrop(
    event: React.DragEvent<HTMLDivElement>,
    layoutKey: string,
    slotKey: string
  ) {
    event.preventDefault();
    const currentPhotoKey = draggedPhotoKey;
    setDragOverSlotKey(null);
    setDraggedPhotoKey(null);
    if (!currentPhotoKey) return;
    const photo = photosByKey.get(currentPhotoKey);
    if (!photo) return;
    const saved = await savePhotoToSlot(photo, layoutKey, slotKey);
    if (saved) {
      setActiveSlot(null);
    }
    if (dragPreviewRef.current) {
      dragPreviewRef.current.remove();
      dragPreviewRef.current = null;
    }
  }
  function handlePrintFolderDragOver(event: React.DragEvent<HTMLDivElement>) {
    if (!draggedPhotoKey) return;
    if (!photosByKey.has(draggedPhotoKey)) return;
    event.preventDefault();
    setIsPrintFolderDragOver(true);
  }
  function handlePrintFolderDragLeave() {
    setIsPrintFolderDragOver(false);
  }
  async function handlePrintFolderDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const currentPhotoKey = draggedPhotoKey;
    setIsPrintFolderDragOver(false);
    setDraggedPhotoKey(null);
    if (!currentPhotoKey) return;
    const photo = photosByKey.get(currentPhotoKey);
    if (!photo) return;
    await addPhotoToPrintFolder(photo);
    if (dragPreviewRef.current) {
      dragPreviewRef.current.remove();
      dragPreviewRef.current = null;
    }
  }
  function updateLayoutsScrollState() {
    const element = layoutsScrollRef.current;
    if (!element) {
      setLayoutsOverflow(false);
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScrollLeft = Math.max(0, element.scrollWidth - element.clientWidth);
    const overflow = maxScrollLeft > 4;
    setLayoutsOverflow(overflow);
    setCanScrollLeft(overflow && element.scrollLeft > 4);
    setCanScrollRight(overflow && element.scrollLeft < maxScrollLeft - 4);
  }
  function scrollLayouts(direction: "left" | "right") {
    if (!layoutsScrollRef.current) return;
    const shift = direction === "left" ? -560 : 560;
    layoutsScrollRef.current.scrollBy({
      left: shift,
      behavior: "smooth",
    });
  }
  function handleLayoutsMouseDown(event: React.MouseEvent<HTMLDivElement>) {
    if (!layoutsScrollRef.current || event.button !== 0) return;
    layoutScrollPointerDownRef.current = true;
    layoutScrollDidMoveRef.current = false;
    layoutScrollStartXRef.current = event.clientX;
    layoutScrollStartLeftRef.current = layoutsScrollRef.current.scrollLeft;
    setIsLayoutsDragging(true);
  }
  function finishLayoutsDragging() {
    layoutScrollPointerDownRef.current = false;
    setIsLayoutsDragging(false);
    if (!layoutScrollDidMoveRef.current) return;
    layoutScrollDidMoveRef.current = false;
    window.setTimeout(() => {
      suppressLayoutClickRef.current = false;
    }, 0);
  }
  async function persistLayoutOrder(nextOrderKeys: string[]) {
    if (!project?.id) return false;
    const normalizedOrderKeys = uniqueStrings(nextOrderKeys).filter(
      (key) => key !== EMPTY_LAYOUT_ORDER_KEY
    );
    const persistedOrderKeys = normalizedOrderKeys.length
      ? normalizedOrderKeys
      : [EMPTY_LAYOUT_ORDER_KEY];
    const { error: deleteError } = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: project.id,
        scope_type: GROUP_ORDER_SCOPE_TYPE,
        scope_key: activeScopeKey,
      });
    if (deleteError) {
      console.error("Ошибка сохранения порядка разворотов:", deleteError);
      return false;
    }
    const rows = persistedOrderKeys.map((layoutKey, index) => ({
      project_id: project.id,
      scope_type: GROUP_ORDER_SCOPE_TYPE,
      scope_key: activeScopeKey,
      layout_key: layoutKey,
      slot_key: String(index + 1).padStart(4, "0"),
      photo_name: layoutKey === EMPTY_LAYOUT_ORDER_KEY ? "empty" : "order",
      photo_src: "",
      photo_full_src: "",
    }));
    if (rows.length > 0) {
      const { error: insertError } = await supabase
        .from("layout_selections")
        .insert(rows);
      if (insertError) {
        console.error("Ошибка сохранения порядка разворотов:", insertError);
        return false;
      }
    }
    return true;
  }
  async function applyLayoutOrder(nextOrderKeys: string[]) {
    const previousOrderKeys = layoutOrderKeys;
    const normalizedOrderKeys = uniqueStrings(nextOrderKeys).filter(
      (key) => key !== EMPTY_LAYOUT_ORDER_KEY
    );
    if (getInitialQuarterCount() > 0 && normalizedOrderKeys.includes("group-layout-1")) {
      const withoutFractional = normalizedOrderKeys.filter((key) => key !== "group-layout-1");
      normalizedOrderKeys.splice(0, normalizedOrderKeys.length, "group-layout-1", ...withoutFractional);
    }
    const persistedOrderKeys = normalizedOrderKeys.length
      ? normalizedOrderKeys
      : [EMPTY_LAYOUT_ORDER_KEY];
    setLayoutOrderKeys(persistedOrderKeys);
    const saved = await persistLayoutOrder(normalizedOrderKeys);
    if (!saved) {
      setLayoutOrderKeys(previousOrderKeys);
      return false;
    }
    return true;
  }
  function openReorderModal() {
    setReorderDraftKeys(reorderableLayouts.map((layout) => layout.key));
    setDraggedLayoutKey(null);
    reorderLastSwapAtRef.current = 0;
    setIsReorderModalOpen(true);
  }
  function closeReorderModal() {
    setIsReorderModalOpen(false);
    setReorderDraftKeys([]);
    setDraggedLayoutKey(null);
    reorderLastSwapAtRef.current = 0;
    if (reorderDragPreviewRef.current) {
      reorderDragPreviewRef.current.remove();
      reorderDragPreviewRef.current = null;
    }
  }
  function handleLayoutCardClick(layoutKey: string) {
    if (suppressLayoutClickRef.current) return;
    setLayoutViewerKey(layoutKey);
  }
  function canDeleteLayout(layout: GroupLayout) {
    return !isFixedLayoutKey(layout.key);
  }
  function canReplaceLayout(layout: GroupLayout) {
    return layout.key !== VIGNETTE_LAYOUT_KEY;
  }
  function handlePageBackgroundClick(event: React.MouseEvent<HTMLElement>) {
    if (!activeSlot) return;
    const target = event.target as HTMLElement | null;
    if (!target) return;
    if (target.closest('[data-stop-clear="true"]')) return;
    setActiveSlot(null);
  }
  function handleReorderDragStart(
    event: React.DragEvent<HTMLDivElement>,
    layoutKey: string
  ) {
    const layout = reorderableLayouts.find((item) => item.key === layoutKey);
    if (layout && isFractionalFirstLayout(layout)) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", layoutKey);
    if (!emptyReorderDragImageRef.current) {
      const img = new Image();
      img.src = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==";
      emptyReorderDragImageRef.current = img;
    }
    event.dataTransfer.setDragImage(emptyReorderDragImageRef.current, 0, 0);
    setDraggedLayoutKey(layoutKey);
    reorderLastSwapAtRef.current = 0;
  }
  function handleReorderDragOver(
    event: React.DragEvent<HTMLDivElement>,
    layoutKey: string
  ) {
    const targetLayout = reorderableLayouts.find((item) => item.key === layoutKey);
    const draggedLayout = reorderableLayouts.find((item) => item.key === draggedLayoutKey);
    if (!draggedLayoutKey || draggedLayoutKey === layoutKey) return;
    if ((targetLayout && isFractionalFirstLayout(targetLayout)) || (draggedLayout && isFractionalFirstLayout(draggedLayout))) return;
    event.preventDefault();
    const now = Date.now();
    if (now - reorderLastSwapAtRef.current < 160) return;
    reorderLastSwapAtRef.current = now;
    setReorderDraftKeys((prev) => {
      const sourceKeys = prev.length ? [...prev] : reorderableLayouts.map((item) => item.key);
      const sourceIndex = sourceKeys.indexOf(draggedLayoutKey);
      const targetIndex = sourceKeys.indexOf(layoutKey);
      if (sourceIndex === -1 || targetIndex === -1) return sourceKeys;
      const temp = sourceKeys[sourceIndex];
      sourceKeys[sourceIndex] = sourceKeys[targetIndex];
      sourceKeys[targetIndex] = temp;
      return sourceKeys;
    });
  }
  function handleReorderDragLeave(_layoutKey: string) {
  }
  function handleReorderDragEnd() {
    setDraggedLayoutKey(null);
    reorderLastSwapAtRef.current = 0;
    if (reorderDragPreviewRef.current) {
      reorderDragPreviewRef.current.remove();
      reorderDragPreviewRef.current = null;
    }
  }
  async function handleReorderDone() {
    const nextOrderKeys = reorderDraftKeys.length
      ? reorderDraftKeys
      : reorderableLayouts.map((layout) => layout.key);
    const saved = await applyLayoutOrder(nextOrderKeys);
    if (saved) {
      closeReorderModal();
    }
  }
  function clearLayoutSelectionsFromState(layoutKey: string) {
    setSelections((prev) => {
      const next: Record<string, SelectionRow> = {};
      for (const [key, value] of Object.entries(prev)) {
        if (value.layout_key === layoutKey) continue;
        next[key] = value;
      }
      return next;
    });
    setActiveSlot((prev) => (prev?.layoutKey === layoutKey ? null : prev));
  }
  function openReplaceLayoutPicker(layoutKey: string) {
    setLayoutVariantTargetKey(layoutKey);
    setIsSpreadPickerOpen(true);
  }
  async function replaceLayoutVariant(layout: GroupLayout, variant: LayoutVariant) {
    if (!project || saving) return;
    setSaving(true);
    setActiveSlot(null);
    setDragOverSlotKey(null);
    setDraggedPhotoKey(null);
    const deleteSelectionsResult = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: project.id,
        scope_type: "group",
        scope_key: activeScopeKey,
        layout_key: layout.key,
      });
    if (deleteSelectionsResult.error) {
      console.error("Ошибка очистки фото перед заменой комбинации:", deleteSelectionsResult.error);
      setSaving(false);
      alert("Не удалось сменить комбинацию разворота");
      return;
    }
    clearLayoutSelectionsFromState(layout.key);
    if (layout.isExtra) {
      const layoutNumber = getLayoutNumber(layout.key);
      const protectedBaseCount = Math.max(1, initialLayoutCountRef.current || 1);
      const extraIndex = layoutNumber - protectedBaseCount - 1;
      const extraRow = extraSpreadRows[extraIndex];
      if (!extraRow) {
        console.error("Не найден дополнительный разворот для замены комбинации");
        setSaving(false);
        alert("Не удалось сменить комбинацию разворота");
        return;
      }
      const { error } = await supabase
        .from("layout_selections")
        .update({ photo_name: variant })
        .eq("id", extraRow.id);
      if (error) {
        console.error("Ошибка смены комбинации дополнительного разворота:", error);
        setSaving(false);
        alert("Не удалось сменить комбинацию разворота");
        return;
      }
      setExtraSpreadRows((prev) =>
        prev.map((item) =>
          item.id === extraRow.id ? { ...item, variant } : item
        )
      );
    } else {
      if (variant === "grid-4h") {
        const { error } = await supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: GROUP_VARIANT_SCOPE_TYPE,
            scope_key: activeScopeKey,
            layout_key: layout.key,
          });
        if (error) {
          console.error("Ошибка сброса комбинации разворота:", error);
          setSaving(false);
          alert("Не удалось сменить комбинацию разворота");
          return;
        }
        setLayoutVariantRows((prev) => {
          const next = { ...prev };
          delete next[layout.key];
          return next;
        });
      } else {
        const { error } = await supabase
          .from("layout_selections")
          .upsert(
            {
              project_id: project.id,
              scope_type: GROUP_VARIANT_SCOPE_TYPE,
              scope_key: activeScopeKey,
              layout_key: layout.key,
              slot_key: "meta",
              photo_name: variant,
              photo_src: "",
              photo_full_src: "",
            },
            {
              onConflict: "project_id,scope_type,scope_key,layout_key,slot_key",
            }
          );
        if (error) {
          console.error("Ошибка смены комбинации разворота:", error);
          setSaving(false);
          alert("Не удалось сменить комбинацию разворота");
          return;
        }
        setLayoutVariantRows((prev) => ({
          ...prev,
          [layout.key]: variant,
        }));
      }
    }
    clearLayoutSelectionsFromState(layout.key);
    setLayoutViewerKey((prev) => (prev === layout.key ? layout.key : prev));
    setLayoutVariantTargetKey(null);
    setIsSpreadPickerOpen(false);
    setHoveredVariantId(null);
    setSaving(false);
  }
  async function syncProjectFavoriteBackup(
    projectId: string,
    nextFavoriteIds: string[]
  ) {
    const cleaned = uniqueStrings(nextFavoriteIds);
    const { error } = await supabase
      .from("projects")
      .update({ favorite_photos: cleaned })
      .eq("id", projectId);
    if (error) {
      console.error("Ошибка резервного сохранения избранного:", error);
      return false;
    }
    setProject((prev) => (prev ? { ...prev, favorite_photos: cleaned } : prev));
    return true;
  }
  async function replaceFavoriteRows(
    projectId: string,
    nextFavoriteIds: string[]
  ) {
    const cleaned = uniqueStrings(nextFavoriteIds);
    setSavingFavorites(true);
    const { error: deleteError } = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: projectId,
        scope_type: FAVORITE_SCOPE_TYPE,
        scope_key: activeScopeKey,
      });
    if (deleteError) {
      console.error("Ошибка сохранения избранного:", deleteError);
      setSavingFavorites(false);
      return false;
    }
    const rows = [
      {
        project_id: projectId,
        scope_type: FAVORITE_SCOPE_TYPE,
        scope_key: activeScopeKey,
        layout_key: FAVORITE_META_LAYOUT_KEY,
        slot_key: FAVORITE_META_SLOT_KEY,
        photo_name: "__favorite_state__",
        photo_src: "",
        photo_full_src: "",
      },
      ...cleaned.map((photoKey) => {
        const matchedPhoto = photosByKey.get(photoKey);
        return {
          project_id: projectId,
          scope_type: FAVORITE_SCOPE_TYPE,
          scope_key: activeScopeKey,
          layout_key: photoKey,
          slot_key: "favorite",
          photo_name: matchedPhoto?.name || photoKey,
          photo_src: photoKey,
          photo_full_src: photoKey,
        };
      }),
    ];
    const { error: insertError } = await supabase
      .from("layout_selections")
      .insert(rows);
    if (insertError) {
      console.error("Ошибка сохранения избранного:", insertError);
      setSavingFavorites(false);
      return false;
    }
    await syncProjectFavoriteBackup(projectId, cleaned);
    setSavingFavorites(false);
    return true;
  }
  async function handleDeleteGroupSpread(layout: GroupLayout) {
    if (!project || saving) return;
    if (!canDeleteLayout(layout)) return;
    const deletedNumber = getLayoutNumber(layout.key);
    const focusAfterDeleteKey = `group-layout-${Math.max(1, deletedNumber - 1)}`;

    if (!layout.isExtra) {
      setSaving(true);
      const currentVisibleOrderKeys = reorderableLayouts.map((item) => item.key);
      const nextOrderKeys = currentVisibleOrderKeys.filter((key) => key !== layout.key);
      const [deleteSelectionsResult, deleteVariantResult] = await Promise.all([
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: "group",
            scope_key: activeScopeKey,
            layout_key: layout.key,
          }),
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: GROUP_VARIANT_SCOPE_TYPE,
            scope_key: activeScopeKey,
            layout_key: layout.key,
          }),
      ]);
      if (deleteSelectionsResult.error || deleteVariantResult.error) {
        console.error(
          "Ошибка удаления разворота:",
          deleteSelectionsResult.error || deleteVariantResult.error
        );
        setSaving(false);
        alert("Не удалось удалить разворот");
        return;
      }
      clearLayoutSelectionsFromState(layout.key);
      setLayoutVariantRows((prev) => {
        const next = { ...prev };
        delete next[layout.key];
        return next;
      });
      if (layoutViewerKey === layout.key) {
        setLayoutViewerKey(null);
      }
      const saved = await applyLayoutOrder(nextOrderKeys);
      setSaving(false);
      setPendingFocusLayoutKey(focusAfterDeleteKey);
      if (!saved) {
        alert("Не удалось удалить разворот");
      }
      return;
    }

    const laterLayouts = [...layouts]
      .filter((item) => getLayoutNumber(item.key) > deletedNumber)
      .sort((a, b) => getLayoutNumber(b.key) - getLayoutNumber(a.key));
    const protectedBaseCount = Math.max(1, initialLayoutCountRef.current || 1);
    const isExtraLayout = deletedNumber > protectedBaseCount;
    if (!isExtraLayout) return;
    const extraIndex = deletedNumber - protectedBaseCount - 1;
    const extraRowToDelete = extraSpreadRows[extraIndex];
    if (!extraRowToDelete) return;
    setSaving(true);
    await Promise.all([
      supabase
        .from("layout_selections")
        .delete()
        .match({
          project_id: project.id,
          scope_type: "group",
          scope_key: activeScopeKey,
          layout_key: layout.key,
        }),
      supabase
        .from("layout_selections")
        .delete()
        .match({
          project_id: project.id,
          scope_type: GROUP_VARIANT_SCOPE_TYPE,
          scope_key: activeScopeKey,
          layout_key: layout.key,
        }),
      supabase
        .from("layout_selections")
        .delete()
        .match({
          project_id: project.id,
          scope_type: GROUP_ORDER_SCOPE_TYPE,
          scope_key: activeScopeKey,
          layout_key: layout.key,
        }),
      supabase
        .from("layout_selections")
        .delete()
        .eq("id", extraRowToDelete.id),
    ]);
    for (const laterLayout of laterLayouts) {
      const oldLayoutKey = laterLayout.key;
      const tempLayoutKey = `__tmp__${oldLayoutKey}`;
      await Promise.all([
        supabase
          .from("layout_selections")
          .update({ layout_key: tempLayoutKey })
          .match({
            project_id: project.id,
            scope_type: "group",
            scope_key: activeScopeKey,
            layout_key: oldLayoutKey,
          }),
        supabase
          .from("layout_selections")
          .update({ layout_key: tempLayoutKey })
          .match({
            project_id: project.id,
            scope_type: GROUP_VARIANT_SCOPE_TYPE,
            scope_key: activeScopeKey,
            layout_key: oldLayoutKey,
          }),
        supabase
          .from("layout_selections")
          .update({ layout_key: tempLayoutKey })
          .match({
            project_id: project.id,
            scope_type: GROUP_ORDER_SCOPE_TYPE,
            scope_key: activeScopeKey,
            layout_key: oldLayoutKey,
          }),
      ]);
    }
    for (const laterLayout of laterLayouts.sort((a, b) => getLayoutNumber(a.key) - getLayoutNumber(b.key))) {
      const oldLayoutKey = laterLayout.key;
      const tempLayoutKey = `__tmp__${oldLayoutKey}`;
      const newLayoutKey = `group-layout-${getLayoutNumber(oldLayoutKey) - 1}`;
      await Promise.all([
        supabase
          .from("layout_selections")
          .update({ layout_key: newLayoutKey })
          .match({
            project_id: project.id,
            scope_type: "group",
            scope_key: activeScopeKey,
            layout_key: tempLayoutKey,
          }),
        supabase
          .from("layout_selections")
          .update({ layout_key: newLayoutKey })
          .match({
            project_id: project.id,
            scope_type: GROUP_VARIANT_SCOPE_TYPE,
            scope_key: activeScopeKey,
            layout_key: tempLayoutKey,
          }),
        supabase
          .from("layout_selections")
          .update({ layout_key: newLayoutKey })
          .match({
            project_id: project.id,
            scope_type: GROUP_ORDER_SCOPE_TYPE,
            scope_key: activeScopeKey,
            layout_key: tempLayoutKey,
          }),
      ]);
    }
    setSaving(false);
    setExtraSpreadRows((prev) => prev.filter((item) => item.id !== extraRowToDelete.id));
    setSelections((prev) => {
      const next: Record<string, SelectionRow> = {};
      for (const row of Object.values(prev)) {
        const rowNumber = getLayoutNumber(row.layout_key);
        if (row.layout_key === layout.key) {
          continue;
        }
        const nextLayoutKey =
          rowNumber > deletedNumber ? `group-layout-${rowNumber - 1}` : row.layout_key;
        next[getSelectionKey(nextLayoutKey, row.slot_key)] = {
          ...row,
          layout_key: nextLayoutKey,
        };
      }
      return next;
    });
    setActiveSlot((prev) => {
      if (!prev) return prev;
      const prevNumber = getLayoutNumber(prev.layoutKey);
      if (prev.layoutKey === layout.key) return null;
      if (prevNumber > deletedNumber) {
        return {
          ...prev,
          layoutKey: `group-layout-${prevNumber - 1}`,
        };
      }
      return prev;
    });
    setLayoutViewerKey((prev) => {
      if (!prev) return prev;
      const prevNumber = getLayoutNumber(prev);
      if (prev === layout.key) return null;
      if (prevNumber > deletedNumber) {
        return `group-layout-${prevNumber - 1}`;
      }
      return prev;
    });
    setLayoutVariantRows((prev) => {
      const next: Record<string, LayoutVariant> = {};
      for (const [key, value] of Object.entries(prev)) {
        if (key === layout.key) continue;
        const keyNumber = getLayoutNumber(key);
        const nextKey = keyNumber > deletedNumber ? `group-layout-${keyNumber - 1}` : key;
        next[nextKey] = value;
      }
      return next;
    });
    setLayoutOrderKeys((prev) =>
      prev
        .filter((key) => key !== layout.key)
        .map((key) => {
          const keyNumber = getLayoutNumber(key);
          return keyNumber > deletedNumber ? `group-layout-${keyNumber - 1}` : key;
        })
    );
    setHoveredLayoutKey(null);
    setLayoutPlusHoverKey(null);
    if (layoutVariantTargetKey === layout.key) {
      setLayoutVariantTargetKey(null);
      setIsSpreadPickerOpen(false);
    }
    setPendingFocusLayoutKey(focusAfterDeleteKey);
  }

  function isPhotoCompatibleWithSlotOrientation(
    photoOrientation: PhotoOrientation,
    slotOrientation: SlotOrientation
  ) {
    if (slotOrientation === "any") return true;
    if (slotOrientation === "horizontal") {
      return photoOrientation !== "vertical";
    }
    if (slotOrientation === "vertical") {
      return photoOrientation !== "horizontal";
    }
    return true;
  }

  function getAutoArrangeSlots(layout: GroupLayout, variant: LayoutVariant) {
    if (isFractionalFirstLayout(layout) && variant === "grid-4h") {
      return createQuarterSlots(getInitialQuarterCount());
    }

    return createExtraVariantSlots(variant);
  }

  function getPhotoOrientationForAutoArrange(
    photo: GalleryPhoto,
    orientationMap: Record<string, PhotoOrientation>,
    ratioMap: Record<string, number>
  ): PhotoOrientation {
    return (
      orientationMap[photo.photoKey] ||
      (getFallbackPhotoRatio(photo.photoKey, ratioMap, orientationMap) >= 1
        ? "horizontal"
        : "vertical")
    );
  }

  async function ensurePhotoMetadataForAutoArrange(photoList: GalleryPhoto[]) {
    const missingPhotos = photoList.filter((photo) => {
      const hasOrientation = Boolean(photoOrientations[photo.photoKey]);
      const hasRatio =
        typeof photoRatios[photo.photoKey] === "number" &&
        Number.isFinite(photoRatios[photo.photoKey]) &&
        photoRatios[photo.photoKey] > 0;

      return !hasOrientation || !hasRatio;
    });

    if (missingPhotos.length === 0) {
      return {
        orientations: { ...photoOrientations },
        ratios: { ...photoRatios },
      };
    }

    const loaded = await Promise.all(
      missingPhotos.map(
        (photo) =>
          new Promise<{
            photoKey: string;
            orientation: PhotoOrientation;
            ratio: number;
          }>((resolve) => {
            const img = new window.Image();

            img.onload = () => {
              const orientation: PhotoOrientation =
                img.naturalWidth > img.naturalHeight
                  ? "horizontal"
                  : img.naturalWidth < img.naturalHeight
                  ? "vertical"
                  : "square";
              const ratio =
                img.naturalWidth > 0 && img.naturalHeight > 0
                  ? img.naturalWidth / img.naturalHeight
                  : orientation === "horizontal"
                  ? 1.45
                  : orientation === "square"
                  ? 1
                  : 0.75;

              resolve({
                photoKey: photo.photoKey,
                orientation,
                ratio,
              });
            };

            img.onerror = () => {
              const orientation = getPhotoOrientation(photo);
              const ratio = getFallbackPhotoRatio(
                photo.photoKey,
                photoRatios,
                photoOrientations
              );

              resolve({
                photoKey: photo.photoKey,
                orientation,
                ratio,
              });
            };

            img.src = buildImageUrl(photo.src);
          })
      )
    );

    const nextOrientations = { ...photoOrientations };
    const nextRatios = { ...photoRatios };

    for (const item of loaded) {
      nextOrientations[item.photoKey] = item.orientation;
      nextRatios[item.photoKey] = item.ratio;
    }

    setPhotoOrientations((prev) => ({
      ...prev,
      ...nextOrientations,
    }));
    setPhotoRatios((prev) => ({
      ...prev,
      ...nextRatios,
    }));

    return {
      orientations: nextOrientations,
      ratios: nextRatios,
    };
  }

  function findCompatiblePhotoIndexForSlot(
    photosPool: GalleryPhoto[],
    slotOrientation: SlotOrientation,
    orientationMap: Record<string, PhotoOrientation>,
    ratioMap: Record<string, number>
  ) {
    const exactMatchIndex = photosPool.findIndex((photo) => {
      const photoOrientation = getPhotoOrientationForAutoArrange(
        photo,
        orientationMap,
        ratioMap
      );

      if (slotOrientation === "horizontal") {
        return photoOrientation === "horizontal";
      }

      if (slotOrientation === "vertical") {
        return photoOrientation === "vertical";
      }

      return true;
    });

    if (exactMatchIndex !== -1) {
      return exactMatchIndex;
    }

    return photosPool.findIndex((photo) =>
      isPhotoCompatibleWithSlotOrientation(
        getPhotoOrientationForAutoArrange(photo, orientationMap, ratioMap),
        slotOrientation
      )
    );
  }

  function assignPhotosToVariantSlots(
    photosPool: GalleryPhoto[],
    slots: GroupSlot[],
    orientationMap: Record<string, PhotoOrientation>,
    ratioMap: Record<string, number>
  ) {
    const remainingPhotos = [...photosPool];
    const assignments: Array<{ slotKey: string; photo: GalleryPhoto }> = [];

    for (const slot of slots) {
      const photoIndex = findCompatiblePhotoIndexForSlot(
        remainingPhotos,
        slot.orientation,
        orientationMap,
        ratioMap
      );

      if (photoIndex === -1) {
        continue;
      }

      const [photo] = remainingPhotos.splice(photoIndex, 1);

      assignments.push({
        slotKey: slot.slotKey,
        photo,
      });
    }

    return {
      assignments,
      remainingPhotos,
    };
  }

  function buildAutoArrangePlan(
    allowCreateExtraLayouts: boolean,
    sourcePhotos: GalleryPhoto[],
    orientationMap: Record<string, PhotoOrientation>,
    ratioMap: Record<string, number>
  ) {
    if (sourcePhotos.length === 0) {
      return {
        error: "Сначала добавь фото в избранное",
      } as const;
    }

    const planningLayouts: GroupLayout[] = orderedLayouts
      .filter((layout) => !isFixedLayoutKey(layout.key))
      .map((layout) => ({
        ...layout,
        slots: [...layout.slots],
      }));

    const maxExtraLayouts = allowCreateExtraLayouts ? Math.max(sourcePhotos.length, 1) : 0;
    const plan: Array<{
      layoutKey: string;
      variant: LayoutVariant;
      assignments: Array<{ slotKey: string; photo: GalleryPhoto }>;
    }> = [];
    let remainingPhotos = [...sourcePhotos];

    const chooseBestVariant = (layout: GroupLayout, photosPool: GalleryPhoto[]) => {
      const candidateVariants = getAvailableVariantCardsForLayout(layout).map((item) => item.id);
      let bestResult:
        | {
            variant: LayoutVariant;
            assignments: Array<{ slotKey: string; photo: GalleryPhoto }>;
            remainingPhotos: GalleryPhoto[];
            emptySlots: number;
          }
        | null = null;

      for (const variant of candidateVariants) {
        const slots = getAutoArrangeSlots(layout, variant);
        const candidate = assignPhotosToVariantSlots(
          photosPool,
          slots,
          orientationMap,
          ratioMap
        );
        const emptySlots = slots.length - candidate.assignments.length;

        if (
          !bestResult ||
          candidate.assignments.length > bestResult.assignments.length ||
          (candidate.assignments.length === bestResult.assignments.length &&
            emptySlots < bestResult.emptySlots)
        ) {
          bestResult = {
            variant,
            assignments: candidate.assignments,
            remainingPhotos: candidate.remainingPhotos,
            emptySlots,
          };
        }
      }

      return (
        bestResult || {
          variant: "grid-4h" as LayoutVariant,
          assignments: [],
          remainingPhotos: [...photosPool],
          emptySlots: 0,
        }
      );
    };

    for (const layout of planningLayouts) {
      const bestVariant = chooseBestVariant(layout, remainingPhotos);

      plan.push({
        layoutKey: layout.key,
        variant: bestVariant.variant,
        assignments: bestVariant.assignments,
      });

      remainingPhotos = bestVariant.remainingPhotos;
    }

    const backCoverSlots = getBackCoverSlotsForAutoArrange();
    if (remainingPhotos.length > 0 && backCoverSlots.length > 0) {
      const backCoverResult = assignPhotosToVariantSlots(
        remainingPhotos,
        backCoverSlots,
        orientationMap,
        ratioMap
      );

      if (backCoverResult.assignments.length > 0) {
        plan.push({
          layoutKey: COVER_LAYOUT_KEY,
          variant: activeCoverVariant,
          assignments: backCoverResult.assignments,
        });
        remainingPhotos = backCoverResult.remainingPhotos;
      }
    }

    let createdExtraLayouts = 0;

    while (
      allowCreateExtraLayouts &&
      remainingPhotos.length > 0 &&
      createdExtraLayouts < maxExtraLayouts
    ) {
      createdExtraLayouts += 1;

      const extraLayout: GroupLayout = {
        key: `__new_extra_${createdExtraLayouts}`,
        title: `${planningLayouts.length + createdExtraLayouts}-й разворот`,
        variant: "grid-4h",
        isExtra: true,
        slots: createQuarterSlots(4),
      };
      const bestVariant = chooseBestVariant(extraLayout, remainingPhotos);

      if (bestVariant.assignments.length === 0) {
        break;
      }

      plan.push({
        layoutKey: extraLayout.key,
        variant: bestVariant.variant,
        assignments: bestVariant.assignments,
      });

      remainingPhotos = bestVariant.remainingPhotos;
    }

    return {
      sourcePhotos,
      placedCount: sourcePhotos.length - remainingPhotos.length,
      overflowCount: remainingPhotos.length,
      plan,
    } as const;
  }

  async function resetGroupDoneStatus() {
    if (!project?.id) return false;

    const { error } = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: project.id,
        scope_type: GROUP_DONE_SCOPE_TYPE,
        scope_key: activeScopeKey,
        layout_key: GROUP_DONE_LAYOUT_KEY,
        slot_key: GROUP_DONE_SLOT_KEY,
      });

    if (error) {
      console.error("Ошибка сброса статуса выбора групповых фото:", error);
      return false;
    }

    setGroupSelectionDone(false);
    return true;
  }

  async function applyAutoArrangeFavorites(
    allowCreateExtraLayouts: boolean,
    forceWithoutIncrease = false
  ) {
    if (!project || runningAutoArrange || clearingLayouts) return;

    const hasManagedSelections = Object.values(selections).some((row) =>
      isAutoArrangeManagedSelection(row.layout_key, row.slot_key)
    );

    if (hasManagedSelections) {
      alert("Авторасстановка избранного работает только когда все развороты и задняя обложка пустые");
      return;
    }

    const sourcePhotos = photos.filter((photo) => favoriteIds.includes(photo.photoKey));

    if (sourcePhotos.length === 0) {
      alert("Сначала добавь фото в избранное");
      return;
    }

    const { orientations, ratios } = await ensurePhotoMetadataForAutoArrange(sourcePhotos);
    const planResult = buildAutoArrangePlan(
      allowCreateExtraLayouts,
      sourcePhotos,
      orientations,
      ratios
    );

    if ("error" in planResult) {
      alert(planResult.error);
      return;
    }

    if (!allowCreateExtraLayouts && planResult.overflowCount > 0 && !forceWithoutIncrease) {
      return;
    }

    setRunningAutoArrange(true);

    const resetDoneOk = await resetGroupDoneStatus();

    if (!resetDoneOk) {
      setRunningAutoArrange(false);
      alert("Не удалось подготовить авторасстановку");
      return;
    }

    const protectedBaseCount = Math.max(
      1,
      initialLayoutCountRef.current || 1
    );
    const existingExtraCount = extraSpreadRows.length;
    let createdExtraIndex = 0;

    const nextBaseVariantRows: Record<string, LayoutVariant> = {};
    const nextExtraVariantById = new Map<string, LayoutVariant>();
    const nextExtraRowsToCreate: Array<{ storageKey: string; variant: LayoutVariant }> = [];
    const nextSelectionRows: Array<{
      project_id: string;
      scope_type: string;
      scope_key: string;
      layout_key: string;
      slot_key: string;
      photo_name: string;
      photo_src: string;
      photo_full_src: string;
    }> = [];

    for (const layoutPlan of planResult.plan) {
      let realLayoutKey = layoutPlan.layoutKey;

      if (layoutPlan.layoutKey.startsWith("__new_extra_")) {
        realLayoutKey = `group-layout-${protectedBaseCount + existingExtraCount + createdExtraIndex + 1}`;
        nextExtraRowsToCreate.push({
          storageKey: `extra-layout-${Date.now()}-${createdExtraIndex}-${Math.random()
            .toString(36)
            .slice(2, 8)}`,
          variant: layoutPlan.variant,
        });
        createdExtraIndex += 1;
      } else if (realLayoutKey !== COVER_LAYOUT_KEY) {
        const layoutNumber = getLayoutNumber(layoutPlan.layoutKey);

        if (layoutNumber > protectedBaseCount) {
          const extraIndex = layoutNumber - protectedBaseCount - 1;
          const extraRow = extraSpreadRows[extraIndex];

          if (extraRow) {
            nextExtraVariantById.set(extraRow.id, layoutPlan.variant);
          }
        } else if (layoutPlan.variant !== "grid-4h") {
          nextBaseVariantRows[realLayoutKey] = layoutPlan.variant;
        }
      }

      for (const assignment of layoutPlan.assignments) {
        nextSelectionRows.push({
          project_id: project.id,
          scope_type: "group",
          scope_key: activeScopeKey,
          layout_key: realLayoutKey,
          slot_key: assignment.slotKey,
          photo_name: assignment.photo.name,
          photo_src: assignment.photo.photoKey,
          photo_full_src: assignment.photo.photoKey,
        });
      }
    }

    const preservedSelectionsEntries = Object.entries(selections).filter(
      ([, row]) => !isAutoArrangeManagedSelection(row.layout_key, row.slot_key)
    );
    const managedSelectionIds = Object.values(selections)
      .filter((row) => isAutoArrangeManagedSelection(row.layout_key, row.slot_key))
      .map((row) => row.id);

    let deleteSelectionsError: { message?: string } | null = null;

    if (managedSelectionIds.length > 0) {
      const deleteSelectionsResult = await supabase
        .from("layout_selections")
        .delete()
        .in("id", managedSelectionIds);

      if (deleteSelectionsResult.error) {
        deleteSelectionsError = deleteSelectionsResult.error;
      }
    }

    if (deleteSelectionsError) {
      console.error("Ошибка авторасстановки избранного:", deleteSelectionsError);
      setRunningAutoArrange(false);
      alert("Не удалось авторасставить фото");
      return;
    }

    const spreadVariantLayoutKeys = orderedLayouts
      .filter((layout) => !isFixedLayoutKey(layout.key))
      .map((layout) => layout.key);

    let deleteBaseVariantsError: { message?: string } | null = null;

    if (spreadVariantLayoutKeys.length > 0) {
      const deleteBaseVariantsResult = await supabase
        .from("layout_selections")
        .delete()
        .match({
          project_id: project.id,
          scope_type: GROUP_VARIANT_SCOPE_TYPE,
          scope_key: activeScopeKey,
        })
        .in("layout_key", spreadVariantLayoutKeys);

      if (deleteBaseVariantsResult.error) {
        deleteBaseVariantsError = deleteBaseVariantsResult.error;
      }
    }

    if (deleteBaseVariantsError) {
      console.error("Ошибка авторасстановки избранного:", deleteBaseVariantsError);
      setRunningAutoArrange(false);
      alert("Не удалось авторасставить фото");
      return;
    }

    const updatedExtraRows = extraSpreadRows.map((row) => ({
      ...row,
      variant: nextExtraVariantById.get(row.id) || "grid-4h",
    }));

    const extraUpdateResults = await Promise.all(
      updatedExtraRows.map((row) =>
        supabase
          .from("layout_selections")
          .update({ photo_name: row.variant })
          .eq("id", row.id)
      )
    );

    const failedExtraUpdate = extraUpdateResults.find((item) => item.error);

    if (failedExtraUpdate?.error) {
      console.error("Ошибка авторасстановки избранного:", failedExtraUpdate.error);
      setRunningAutoArrange(false);
      alert("Не удалось авторасставить фото");
      return;
    }

    let createdExtraRows: ExtraSpreadRow[] = [];

    if (nextExtraRowsToCreate.length > 0) {
      const { data, error } = await supabase
        .from("layout_selections")
        .insert(
          nextExtraRowsToCreate.map((item) => ({
            project_id: project.id,
            scope_type: EXTRA_LAYOUT_SCOPE_TYPE,
            scope_key: activeScopeKey,
            layout_key: item.storageKey,
            slot_key: "meta",
            photo_name: item.variant,
            photo_src: "",
            photo_full_src: "",
          }))
        )
        .select("id, layout_key, photo_name");

      if (error) {
        console.error("Ошибка авторасстановки избранного:", error);
        setRunningAutoArrange(false);
        alert("Не удалось добавить общие развороты");
        return;
      }

      createdExtraRows = sortExtraSpreadRows(
        (Array.isArray(data) ? data : []).map(
          (item: { id: string; layout_key?: string; photo_name?: string | null }) => ({
            id: item.id,
            storageKey: item.layout_key || item.id,
            variant: normalizeLayoutVariant(item.photo_name),
          })
        )
      );
    }

    if (Object.keys(nextBaseVariantRows).length > 0) {
      const { error } = await supabase.from("layout_selections").insert(
        Object.entries(nextBaseVariantRows).map(([layoutKey, variant]) => ({
          project_id: project.id,
          scope_type: GROUP_VARIANT_SCOPE_TYPE,
          scope_key: activeScopeKey,
          layout_key: layoutKey,
          slot_key: "meta",
          photo_name: variant,
          photo_src: "",
          photo_full_src: "",
        }))
      );

      if (error) {
        console.error("Ошибка авторасстановки избранного:", error);
        setRunningAutoArrange(false);
        alert("Не удалось авторасставить фото");
        return;
      }
    }

    let insertedSelections: SelectionRow[] = [];

    if (nextSelectionRows.length > 0) {
      const { data, error } = await supabase
        .from("layout_selections")
        .insert(nextSelectionRows)
        .select("id, layout_key, slot_key, photo_name, photo_src, photo_full_src");

      if (error) {
        console.error("Ошибка авторасстановки избранного:", error);
        setRunningAutoArrange(false);
        alert("Не удалось авторасставить фото");
        return;
      }

      insertedSelections = (Array.isArray(data) ? data : []) as SelectionRow[];
    }

    const nextSelectionsMap: Record<string, SelectionRow> = Object.fromEntries(
      preservedSelectionsEntries
    );

    for (const row of insertedSelections) {
      nextSelectionsMap[getSelectionKey(row.layout_key, row.slot_key)] = row;
    }

    setSelections(nextSelectionsMap);
    setLayoutVariantRows({
      ...Object.fromEntries(
        Object.entries(layoutVariantRows).filter(([layoutKey]) => isFixedLayoutKey(layoutKey))
      ),
      ...nextBaseVariantRows,
    });
    setExtraSpreadRows(sortExtraSpreadRows([...updatedExtraRows, ...createdExtraRows]));
    setActiveSlot(null);
    setLayoutViewerKey(null);
    setLayoutVariantTargetKey(null);
    setIsSpreadPickerOpen(false);
    setRunningAutoArrange(false);
  }

  async function handleClearSelection() {
    if (!project || clearingLayouts || runningAutoArrange) return;

    setClearingLayouts(true);

    const resetDoneOk = await resetGroupDoneStatus();

    if (!resetDoneOk) {
      setClearingLayouts(false);
      alert("Не удалось очистить выбор");
      return;
    }

    const [deleteSelectionsResult, deleteBaseVariantsResult, deleteExtraRowsResult, deleteOrderResult, deletePrintRowsResult] =
      await Promise.all([
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: "group",
            scope_key: activeScopeKey,
          }),
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: GROUP_VARIANT_SCOPE_TYPE,
            scope_key: activeScopeKey,
          }),
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: EXTRA_LAYOUT_SCOPE_TYPE,
            scope_key: activeScopeKey,
          }),
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: GROUP_ORDER_SCOPE_TYPE,
            scope_key: activeScopeKey,
          }),
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: PRINT_20X30_SCOPE_TYPE,
            scope_key: activeScopeKey,
          }),
      ]);

    const failedResult = [
      deleteSelectionsResult,
      deleteBaseVariantsResult,
      deleteExtraRowsResult,
      deleteOrderResult,
      deletePrintRowsResult,
    ].find((item) => item.error);

    if (failedResult?.error) {
      console.error("Ошибка очистки выбора:", failedResult.error);
      setClearingLayouts(false);
      alert("Не удалось очистить выбор");
      return;
    }

    setSelections({});
    setPrintSelections({});
    setLayoutVariantRows({});
    setExtraSpreadRows([]);
    setLayoutOrderKeys([]);
    setActiveSlot(null);
    setLayoutViewerKey(null);
    setLayoutVariantTargetKey(null);
    setIsSpreadPickerOpen(false);
    setClearingLayouts(false);
  }

  const usedPhotoIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of Object.values(selections)) {
      const resolved = resolvePhotoFromSelection(item);
      if (resolved?.photoKey) {
        ids.add(resolved.photoKey);
        continue;
      }
      if (item.photo_full_src) {
        ids.add(item.photo_full_src);
        continue;
      }
      if (item.photo_src) {
        ids.add(item.photo_src);
      }
    }
    return ids;
  }, [selections, photosByKey, photosByName]);
  const printPhotoIds = useMemo(() => {
    return new Set(
      Object.entries(printSelections)
        .filter(([, group]) => (group?.rows.length || 0) > 0)
        .map(([photoKey]) => photoKey)
    );
  }, [printSelections]);
  const printPhotos = useMemo(() => {
    return Object.values(printSelections)
      .map((group) => {
        const firstRow = group.rows[0];
        if (!firstRow) return null;
        const resolved = resolvePhotoFromSelection(firstRow);
        if (resolved) {
          return {
            photo: resolved,
            photoKey: group.photoKey,
            count: group.rows.length,
          };
        }
        const fallbackKey =
          firstRow.photo_full_src || firstRow.photo_src || firstRow.layout_key || group.photoKey;
        if (fallbackKey && photosByKey.has(fallbackKey)) {
          const fallbackPhoto = photosByKey.get(fallbackKey);
          if (fallbackPhoto) {
            return {
              photo: fallbackPhoto,
              photoKey: group.photoKey,
              count: group.rows.length,
            };
          }
        }
        return null;
      })
      .filter((item): item is PrintPhotoEntry => Boolean(item));
  }, [printSelections, photosByKey, photosByName]);
  const printTotalCount = useMemo(() => {
    return printPhotos.reduce((sum, item) => sum + item.count, 0);
  }, [printPhotos]);
  const printFolderPreviewItems = useMemo(() => {
    return printPhotos.slice(0, 4);
  }, [printPhotos]);
  const filteredPhotos = useMemo(() => {
    return photos.filter((photo) => {
      if (showFavoritesOnly && !favoriteIds.includes(photo.photoKey)) {
        return false;
      }
      if (showUsedOnly && !usedPhotoIds.has(photo.photoKey)) {
        return false;
      }
      if (showPrintOnly && !printPhotoIds.has(photo.photoKey)) {
        return false;
      }
      const orientation = getPhotoOrientation(photo);
      if (showHorizontalOnly && !showVerticalOnly && orientation !== "horizontal") {
        return false;
      }
      if (showVerticalOnly && !showHorizontalOnly && orientation !== "vertical") {
        return false;
      }
      return true;
    });
  }, [
    photos,
    favoriteIds,
    showFavoritesOnly,
    showUsedOnly,
    showPrintOnly,
    showHorizontalOnly,
    showVerticalOnly,
    usedPhotoIds,
    printPhotoIds,
    photoOrientations,
    photoRatios,
  ]);
  const allPhotoEntries = useMemo(
    () =>
      filteredPhotos.map((photo, index) => ({
        photo,
        globalIndex: index,
      })),
    [filteredPhotos]
  );
  const allJustifiedRows = useMemo(
    () =>
      buildJustifiedRows(
        allPhotoEntries,
        galleryWidth,
        photoRatios,
        photoOrientations
      ),
    [allPhotoEntries, galleryWidth, photoRatios, photoOrientations]
  );
  const pagedGalleryRows = useMemo(
    () => buildPagedGalleryRows(allJustifiedRows),
    [allJustifiedRows]
  );
  const totalPages = Math.max(1, pagedGalleryRows.length || 1);
  const justifiedRows = pagedGalleryRows[currentPage - 1] || [];
  const viewerPhoto = viewerIndex !== null ? filteredPhotos[viewerIndex] : null;
  const mobilePhotoPages = useMemo(() => {
    const entries = filteredPhotos.map((photo, globalIndex) => ({
      photo,
      globalIndex,
      span: getPhotoOrientation(photo) === "horizontal" ? 2 : 1,
    }));
    if (entries.length === 0) return [] as Array<Array<{ photo: GalleryPhoto; globalIndex: number }>>;
    const pages: Array<Array<{ photo: GalleryPhoto; globalIndex: number }>> = [];
    let startIndex = 0;
    while (startIndex < entries.length) {
      const remaining = entries.length - startIndex;
      let minCount = remaining > MOBILE_MAX_PHOTOS_PER_PAGE ? MOBILE_MIN_PHOTOS_PER_PAGE : 1;
      let maxCount = remaining > MOBILE_MAX_PHOTOS_PER_PAGE ? MOBILE_MAX_PHOTOS_PER_PAGE : remaining;
      let bestCount = maxCount;
      let bestScore = Number.POSITIVE_INFINITY;
      for (let count = minCount; count <= maxCount; count += 1) {
        const left = remaining - count;
        if (left > 0 && left < MOBILE_MIN_PHOTOS_PER_PAGE) continue;
        const slice = entries.slice(startIndex, startIndex + count);
        const spanSum = slice.reduce((sum, item) => sum + item.span, 0);
        const rowRemainder = spanSum % 4;
        const score =
          Math.abs(count - MOBILE_TARGET_PHOTOS_PER_PAGE) * 10 +
          (rowRemainder === 0 ? 0 : 120 + rowRemainder * 12) +
          (left === 0 ? 0 : 4);
        if (score < bestScore) {
          bestScore = score;
          bestCount = count;
        }
      }
      const page = entries
        .slice(startIndex, startIndex + bestCount)
        .map(({ photo, globalIndex }) => ({ photo, globalIndex }));
      pages.push(page);
      startIndex += bestCount;
    }
    return pages;
  }, [filteredPhotos, photoOrientations]);
  const mobileTotalPages = Math.max(1, mobilePhotoPages.length || 1);
  const mobilePagePhotos = mobilePhotoPages[currentPage - 1] || [];
  const mobilePageNumbers = Array.from({ length: mobileTotalPages }, (_, index) => index + 1);
  const layoutViewer = layoutViewerKey
    ? orderedLayouts.find((item) => item.key === layoutViewerKey) || null
    : null;
  const pickerTargetLayout = layoutVariantTargetKey
    ? orderedLayouts.find((item) => item.key === layoutVariantTargetKey) || null
    : null;
  const pickerVariants = pickerTargetLayout
    ? getAvailableVariantCardsForLayout(pickerTargetLayout)
    : SPREAD_VARIANTS;
  const selectionDoneValidation = useMemo(() => {
    const coverFrontKey = getSelectionKey(COVER_LAYOUT_KEY, "cover-front");
    const coverBackTopKey = getSelectionKey(COVER_LAYOUT_KEY, "cover-back-top");
    const coverBackBottomKey = getSelectionKey(COVER_LAYOUT_KEY, "cover-back-bottom");
    const spreadLayouts = orderedLayouts.filter(
      (layout) => layout.key !== COVER_LAYOUT_KEY && layout.key !== VIGNETTE_LAYOUT_KEY
    );
    const firstSpreadLayout = spreadLayouts[0] || null;
    const firstSpreadKeys =
      firstSpreadLayout?.slots.map((slot) => getSelectionKey(firstSpreadLayout.key, slot.slotKey)) || [];
    const enableReasons: string[] = [];
    const finalReasons: string[] = [];
    if (!selections[coverFrontKey]) {
      enableReasons.push("Сначала выбери фото на переднюю обложку");
    }
    if (!firstSpreadLayout || firstSpreadKeys.length === 0) {
      enableReasons.push("Сначала добавь 1-й разворот");
    } else if (firstSpreadKeys.some((key) => !selections[key])) {
      enableReasons.push("Сначала полностью заполни 1-й разворот");
    }
    if (layoutVariantRows[COVER_LAYOUT_KEY] === "cover-back-2h") {
      const hasBackTop = Boolean(selections[coverBackTopKey]);
      const hasBackBottom = Boolean(selections[coverBackBottomKey]);
      if (hasBackTop !== hasBackBottom) {
        finalReasons.push("На заднюю обложку нужно выбрать ещё одно горизонтальное фото");
      }
    }
    const startedExtraLayouts = spreadLayouts.slice(1);
    for (const layout of startedExtraLayouts) {
      const keys = layout.slots.map((slot) => getSelectionKey(layout.key, slot.slotKey));
      const filledCount = keys.filter((key) => Boolean(selections[key])).length;
      if (filledCount > 0 && filledCount < keys.length) {
        finalReasons.push(`В макете "${layout.title}" не хватает фото`);
        break;
      }
    }
    return {
      canEnable: enableReasons.length === 0,
      enableReason: enableReasons[0] || "",
      canMark: enableReasons.length === 0 && finalReasons.length === 0,
      reason: finalReasons[0] || enableReasons[0] || "",
    };
  }, [orderedLayouts, selections, layoutVariantRows]);
  const canEnableGroupDone = selectionDoneValidation.canEnable;
  const groupDoneEnableReason = selectionDoneValidation.enableReason;
  const canMarkGroupDone = selectionDoneValidation.canMark;
  const groupDoneBlockedReason = selectionDoneValidation.reason;
  const hasAnyPlacedPhotos = Object.values(selections).some((row) =>
    isAutoArrangeManagedSelection(row.layout_key, row.slot_key)
  );
  async function loadSelections(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("id, layout_key, slot_key, photo_name, photo_src, photo_full_src")
      .eq("project_id", projectId)
      .eq("scope_type", "group")
      .eq("scope_key", activeScopeKey);
    if (error) {
      console.error("Ошибка загрузки выборов:", error);
      return;
    }
    const map: Record<string, SelectionRow> = {};
    for (const item of data || []) {
      map[getSelectionKey(item.layout_key, item.slot_key)] = item as SelectionRow;
    }
    setSelections(map);
  }
  async function loadExtraSpreads(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("id, layout_key, photo_name")
      .eq("project_id", projectId)
      .eq("scope_type", EXTRA_LAYOUT_SCOPE_TYPE)
      .eq("scope_key", activeScopeKey);
    if (error) {
      console.error("Ошибка загрузки дополнительных разворотов:", error);
      setExtraSpreadRows([]);
      return;
    }
    const prepared = sortExtraSpreadRows(
      (data || []).map(
        (item: { id: string; layout_key?: string; photo_name?: string | null }) => ({
          id: item.id,
          storageKey: item.layout_key || item.id,
          variant: normalizeLayoutVariant(item.photo_name),
        })
      )
    );
    setExtraSpreadRows(prepared);
  }
  async function loadLayoutVariants(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("layout_key, photo_name")
      .eq("project_id", projectId)
      .eq("scope_type", GROUP_VARIANT_SCOPE_TYPE)
      .eq("scope_key", activeScopeKey);
    if (error) {
      console.error("Ошибка загрузки комбинаций разворотов:", error);
      setLayoutVariantRows({});
      return;
    }
    const map: Record<string, LayoutVariant> = {};
    for (const item of data || []) {
      const layoutKey = item.layout_key || "";
      if (!layoutKey) continue;
      map[layoutKey] = normalizeLayoutVariant(item.photo_name);
    }
    setLayoutVariantRows(map);
  }
  async function loadLayoutOrder(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("layout_key, slot_key")
      .eq("project_id", projectId)
      .eq("scope_type", GROUP_ORDER_SCOPE_TYPE)
      .eq("scope_key", activeScopeKey);
    if (error) {
      console.error("Ошибка загрузки порядка разворотов:", error);
      setLayoutOrderKeys([]);
      return;
    }
    const ordered = (Array.isArray(data) ? data : [])
      .sort((a, b) => String(a.slot_key || "").localeCompare(String(b.slot_key || "")))
      .map((item) => item.layout_key || "")
      .filter(Boolean);
    setLayoutOrderKeys(ordered);
  }
  async function loadPrintSelections(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("id, layout_key, slot_key, photo_name, photo_src, photo_full_src")
      .eq("project_id", projectId)
      .eq("scope_type", PRINT_20X30_SCOPE_TYPE)
      .eq("scope_key", activeScopeKey);
    if (error) {
      console.error("Ошибка загрузки фото на печать 20х30:", error);
      setPrintSelections({});
      return;
    }
    const map: Record<string, PrintSelectionGroup> = {};
    for (const item of data || []) {
      const prepared = item as SelectionRow;
      const printKey =
        prepared.photo_full_src || prepared.photo_src || prepared.layout_key || prepared.id;
      if (!printKey) continue;
      const current = map[printKey]?.rows || [];
      map[printKey] = {
        photoKey: printKey,
        rows: [...current, prepared],
      };
    }
    setPrintSelections(map);
  }
  async function loadGroupSelectionDone(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("id")
      .eq("project_id", projectId)
      .eq("scope_type", GROUP_DONE_SCOPE_TYPE)
      .eq("scope_key", activeScopeKey)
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
  async function loadFavorites(projectId: string, fallbackFavorites: string[]) {
    const backupFavorites = uniqueStrings(fallbackFavorites);
    const { data, error } = await supabase
      .from("layout_selections")
      .select("layout_key, slot_key, photo_src, photo_full_src")
      .eq("project_id", projectId)
      .eq("scope_type", FAVORITE_SCOPE_TYPE)
      .eq("scope_key", activeScopeKey);
    if (error) {
      console.error("Ошибка загрузки избранного:", error);
      favoriteSeedIdsRef.current = backupFavorites;
      setFavoriteIds(backupFavorites);
      favoritesLoadedRef.current = true;
      return;
    }
    const rows = Array.isArray(data) ? data : [];
    const hasFavoriteMetaRow = rows.some(
      (item: { layout_key?: string; slot_key?: string }) =>
        item.layout_key === FAVORITE_META_LAYOUT_KEY &&
        item.slot_key === FAVORITE_META_SLOT_KEY
    );
    const sharedFavorites = uniqueStrings(
      rows
        .filter(
          (item: { layout_key?: string; slot_key?: string }) =>
            !(
              item.layout_key === FAVORITE_META_LAYOUT_KEY &&
              item.slot_key === FAVORITE_META_SLOT_KEY
            )
        )
        .map(
          (item: {
            layout_key?: string;
            photo_src?: string;
            photo_full_src?: string;
          }) => item.photo_full_src || item.photo_src || item.layout_key || ""
        )
        .filter(Boolean)
    );
    if (hasFavoriteMetaRow || sharedFavorites.length > 0) {
      favoriteSeedIdsRef.current = [];
      setFavoriteIds(sharedFavorites);
      favoritesLoadedRef.current = true;
      if (!arraysEqual(sharedFavorites, backupFavorites)) {
        void syncProjectFavoriteBackup(projectId, sharedFavorites);
      }
      return;
    }
    favoriteSeedIdsRef.current = backupFavorites;
    setFavoriteIds(backupFavorites);
    favoritesLoadedRef.current = true;
  }
  async function loadFolders(publicKey: string) {
    if (!publicKey) {
      setFolders([]);
      setFoldersErrorText("У проекта нет ссылки на папки детей");
      return;
    }
    setLoadingFolders(true);
    setFoldersErrorText("");
    try {
      const res = await fetch(
        `/api/yandex-browser?mode=list-folders&publicKey=${encodeURIComponent(publicKey)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        setFolders([]);
        setFoldersErrorText(json?.error || "Не удалось загрузить папки детей");
        setLoadingFolders(false);
        return;
      }
      setFolders(Array.isArray(json?.folders) ? json.folders : []);
    } catch (error) {
      console.error("Ошибка загрузки папок детей:", error);
      setFolders([]);
      setFoldersErrorText("Не удалось загрузить папки детей");
    }
    setLoadingFolders(false);
  }
  async function loadPhotos(publicKey: string, childFolderPath: string) {
    if (!publicKey) {
      setPhotos([]);
      setPhotosError("У проекта нет ссылки на фото детей");
      return;
    }
    setLoadingPhotos(true);
    setPhotosError("");
    try {
      const res = await fetch(
        `/api/yandex-browser?mode=collect-photos&publicKey=${encodeURIComponent(publicKey)}&folderPath=${encodeURIComponent(childFolderPath)}`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) {
        setPhotos([]);
        setPhotosError(json?.error || "Не удалось загрузить фото");
        setLoadingPhotos(false);
        return;
      }
      const prepared = Array.isArray(json?.photos)
        ? json.photos
            .filter(
              (item: GalleryPhoto) =>
                item?.src &&
                (item?.fullSrc || item?.src)
            )
            .map((item: GalleryPhoto) => ({
              ...item,
              photoKey: item.photoKey || item.fullSrc || item.src,
              folderPath: item.folderPath || childFolderPath,
            }))
        : [];
      setPhotos(prepared);
      setCurrentPage(1);
      setPhotoOrientations({});
      setPhotoRatios({});
    } catch (error) {
      console.error("Ошибка загрузки фото:", error);
      setPhotos([]);
      setPhotosError("Не удалось загрузить фото");
    }
    setLoadingPhotos(false);
  }
  function isFavorite(photo: GalleryPhoto) {
    return favoriteIds.includes(photo.photoKey);
  }
  async function toggleFavorite(photo: GalleryPhoto) {
    if (!project?.id) return;
    const id = photo.photoKey;
    const previousFavoriteIds = favoriteIds;
    const nextFavoriteIds = uniqueStrings(
      favoriteIds.includes(id)
        ? favoriteIds.filter((item) => item !== id)
        : [...favoriteIds, id]
    );
    favoriteSeedIdsRef.current = [];
    setFavoriteIds(nextFavoriteIds);
    const saved = await replaceFavoriteRows(project.id, nextFavoriteIds);
    if (!saved) {
      setFavoriteIds(previousFavoriteIds);
    }
  }
  async function trimGroupHistorySnapshots(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("scope_key, photo_name")
      .eq("project_id", projectId)
      .eq("scope_type", GROUP_HISTORY_META_SCOPE_TYPE);
    if (error) {
      console.error("Ошибка очистки истории групповых фото:", error);
      return false;
    }
    const rows = Array.isArray(data)
      ? data
          .map((item: any) => ({
            scopeKey: String(item.scope_key || ""),
            createdAt: String(item.photo_name || ""),
          }))
          .filter((item) => item.scopeKey)
          .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      : [];
    if (rows.length <= 10) {
      return true;
    }
    const keepKeys = uniqueStrings([
      rows[0]?.scopeKey || "",
      ...rows.slice(-9).map((item) => item.scopeKey),
    ]).filter(Boolean);
    const removeKeys = rows
      .map((item) => item.scopeKey)
      .filter((key) => !keepKeys.includes(key));
    if (removeKeys.length === 0) {
      return true;
    }
    const scopeTypes = [
      GROUP_HISTORY_META_SCOPE_TYPE,
      GROUP_HISTORY_MAIN_SCOPE_TYPE,
      GROUP_HISTORY_EXTRA_SCOPE_TYPE,
      GROUP_HISTORY_VARIANT_SCOPE_TYPE,
      GROUP_HISTORY_ORDER_SCOPE_TYPE,
    ];
    const results = await Promise.all(
      scopeTypes.map((scopeType) =>
        supabase
          .from("layout_selections")
          .delete()
          .eq("project_id", projectId)
          .eq("scope_type", scopeType)
          .in("scope_key", removeKeys)
      )
    );
    const failed = results.find((result) => result.error);
    if (failed?.error) {
      console.error("Ошибка очистки старых точек сохранения:", failed.error);
      return false;
    }
    return true;
  }
  async function createGroupHistorySnapshot(projectId: string) {
    const safeScopePrefix = activeScopeKey.replace(/[^a-zA-Z0-9_-]+/g, "_");
    const snapshotKey = `${safeScopePrefix}-snapshot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = new Date().toISOString();
    const scopePairs = [
      { current: "group", snapshot: GROUP_HISTORY_MAIN_SCOPE_TYPE },
      { current: EXTRA_LAYOUT_SCOPE_TYPE, snapshot: GROUP_HISTORY_EXTRA_SCOPE_TYPE },
      { current: GROUP_VARIANT_SCOPE_TYPE, snapshot: GROUP_HISTORY_VARIANT_SCOPE_TYPE },
      { current: GROUP_ORDER_SCOPE_TYPE, snapshot: GROUP_HISTORY_ORDER_SCOPE_TYPE },
    ];
    const loaded = await Promise.all(
      scopePairs.map(async (pair) => {
        const result = await supabase
          .from("layout_selections")
          .select("layout_key, slot_key, photo_name, photo_src, photo_full_src")
          .eq("project_id", projectId)
          .eq("scope_type", pair.current)
          .eq("scope_key", activeScopeKey);
        return { ...pair, ...result };
      })
    );
    const failedLoad = loaded.find((item) => item.error);
    if (failedLoad?.error) {
      console.error("Ошибка сохранения точки выбора:", failedLoad.error);
      return false;
    }
    const rows = [
      {
        project_id: projectId,
        scope_type: GROUP_HISTORY_META_SCOPE_TYPE,
        scope_key: snapshotKey,
        layout_key: "__snapshot__",
        slot_key: "meta",
        photo_name: createdAt,
        photo_src: "",
        photo_full_src: "",
      },
      ...loaded.flatMap((item) =>
        (Array.isArray(item.data) ? item.data : []).map((row: any) => ({
          project_id: projectId,
          scope_type: item.snapshot,
          scope_key: snapshotKey,
          layout_key: row.layout_key || "",
          slot_key: row.slot_key || "",
          photo_name: row.photo_name || "",
          photo_src: row.photo_src || "",
          photo_full_src: row.photo_full_src || "",
        }))
      ),
    ];
    const { error: insertError } = await supabase.from("layout_selections").insert(rows);
    if (insertError) {
      console.error("Ошибка сохранения точки выбора:", insertError);
      return false;
    }
    await trimGroupHistorySnapshots(projectId);
    return true;
  }
  async function toggleGroupSelectionDone() {
    if (!project?.id || savingSelectionDone) return;
    const nextValue = !groupSelectionDone;
    const previousValue = groupSelectionDone;
    if (nextValue) {
      if (!canEnableGroupDone) {
        alert(groupDoneEnableReason || "Сначала заполни обязательные фото");
        return;
      }
      if (!canMarkGroupDone) {
        alert(groupDoneBlockedReason || "Сначала заполни обязательные фото");
        return;
      }
    }
    setGroupSelectionDone(nextValue);
    setSavingSelectionDone(true);
    if (nextValue) {
      const { error } = await supabase.from("layout_selections").upsert(
        {
          project_id: project.id,
          scope_type: GROUP_DONE_SCOPE_TYPE,
          scope_key: activeScopeKey,
          layout_key: GROUP_DONE_LAYOUT_KEY,
          slot_key: GROUP_DONE_SLOT_KEY,
          photo_name: "__group_done__",
          photo_src: "",
          photo_full_src: "",
        },
        {
          onConflict: "project_id,scope_type,scope_key,layout_key,slot_key",
        }
      );
      if (error) {
        console.error("Ошибка сохранения статуса выбора групповых фото:", error);
        setGroupSelectionDone(previousValue);
        setSavingSelectionDone(false);
        alert("Не удалось сохранить статус выбора фото");
        return;
      }
      const snapshotSaved = await createGroupHistorySnapshot(project.id);
      setSavingSelectionDone(false);
      if (!snapshotSaved) {
        await supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: GROUP_DONE_SCOPE_TYPE,
            scope_key: activeScopeKey,
            layout_key: GROUP_DONE_LAYOUT_KEY,
            slot_key: GROUP_DONE_SLOT_KEY,
          });
        setGroupSelectionDone(previousValue);
        alert("Не удалось сохранить точку восстановления");
      }
      return;
    }
    const { error } = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: project.id,
        scope_type: GROUP_DONE_SCOPE_TYPE,
        scope_key: activeScopeKey,
        layout_key: GROUP_DONE_LAYOUT_KEY,
        slot_key: GROUP_DONE_SLOT_KEY,
      });
    setSavingSelectionDone(false);
    if (error) {
      console.error("Ошибка удаления статуса выбора групповых фото:", error);
      setGroupSelectionDone(previousValue);
      alert("Не удалось сохранить статус выбора фото");
    }
  }
  async function savePhotoToSlot(
    photo: GalleryPhoto,
    layoutKey: string,
    slotKey: string
  ) {
    if (!project) return false;
    const check = canPlacePhotoInSlot(photo, layoutKey, slotKey);
    if (!check.allowed) {
      alert(check.reason);
      return false;
    }
    setSaving(true);
    const payload = {
      project_id: project.id,
      scope_type: "group",
      scope_key: activeScopeKey,
      layout_key: layoutKey,
      slot_key: slotKey,
      photo_name: photo.name,
      photo_src: photo.photoKey,
      photo_full_src: photo.photoKey,
    };
    const { data, error } = await supabase
      .from("layout_selections")
      .upsert(payload, {
        onConflict: "project_id,scope_type,scope_key,layout_key,slot_key",
      })
      .select("id, layout_key, slot_key, photo_name, photo_src, photo_full_src")
      .single();
    setSaving(false);
    if (error) {
      console.error("Ошибка сохранения фото в слот:", error);
      alert("Не удалось сохранить фото");
      return false;
    }
    setSelections((prev) => ({
      ...prev,
      [getSelectionKey(layoutKey, slotKey)]: data as SelectionRow,
    }));
    return true;
  }
  async function assignPhotoToSlot(photo: GalleryPhoto) {
    if (!activeSlot) return;
    const saved = await savePhotoToSlot(
      photo,
      activeSlot.layoutKey,
      activeSlot.slotKey
    );
    if (saved) {
      setActiveSlot(null);
    }
  }
  async function removePhotoFromSlot(layoutKey: string, slotKey: string) {
    if (!project) return;
    setSaving(true);
    const { error } = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: project.id,
        scope_type: "group",
        scope_key: activeScopeKey,
        layout_key: layoutKey,
        slot_key: slotKey,
      });
    setSaving(false);
    if (error) {
      console.error("Ошибка удаления фото из слота:", error);
      alert("Не удалось удалить фото");
      return;
    }
    setSelections((prev) => {
      const next = { ...prev };
      delete next[getSelectionKey(layoutKey, slotKey)];
      return next;
    });
  }
  async function addPhotoToPrintFolder(photo: GalleryPhoto) {
    if (!project?.id) return false;
    const payload = {
      project_id: project.id,
      scope_type: PRINT_20X30_SCOPE_TYPE,
      scope_key: activeScopeKey,
      layout_key: photo.photoKey,
      slot_key: `print-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      photo_name: photo.name,
      photo_src: photo.photoKey,
      photo_full_src: photo.photoKey,
    };
    const { data, error } = await supabase
      .from("layout_selections")
      .insert(payload)
      .select("id, layout_key, slot_key, photo_name, photo_src, photo_full_src")
      .single();
    if (error) {
      console.error("Ошибка добавления фото в печать 20х30:", error);
      alert("Не удалось добавить фото в печать 20х30");
      return false;
    }
    const row = data as SelectionRow;
    const printKey = getPrintSelectionKey(row) || photo.photoKey;
    setPrintSelections((prev) => {
      const currentRows = prev[printKey]?.rows || [];
      return {
        ...prev,
        [printKey]: {
          photoKey: printKey,
          rows: [...currentRows, row],
        },
      };
    });
    return true;
  }
  async function removePhotoFromPrintFolder(photoKey: string, removeAll = false) {
    if (!project?.id) return;
    const group = printSelections[photoKey];
    const rows = group?.rows || [];
    if (!rows.length) return;
    const rowsToDelete = removeAll ? rows : [rows[rows.length - 1]];
    const rowIds = rowsToDelete.map((item) => item.id).filter(Boolean);
    let error: { message?: string } | null = null;
    if (rowIds.length) {
      const response = await supabase
        .from("layout_selections")
        .delete()
        .in("id", rowIds);
      error = response.error;
    } else {
      const fallbackRow = rowsToDelete[0];
      const response = await supabase
        .from("layout_selections")
        .delete()
        .match({
          project_id: project.id,
          scope_type: PRINT_20X30_SCOPE_TYPE,
          scope_key: activeScopeKey,
          layout_key: fallbackRow?.layout_key || photoKey,
          slot_key: fallbackRow?.slot_key || "print",
        });
      error = response.error;
    }
    if (error) {
      console.error("Ошибка удаления фото из печати 20х30:", error);
      alert("Не удалось удалить фото из печати 20х30");
      return;
    }
    setPrintSelections((prev) => {
      const currentRows = prev[photoKey]?.rows || [];
      const rowsToDeleteIds = new Set(rowsToDelete.map((item) => item.id).filter(Boolean));
      const nextRows = rowsToDeleteIds.size
        ? currentRows.filter((item) => !rowsToDeleteIds.has(item.id))
        : currentRows.slice(0, Math.max(0, currentRows.length - rowsToDelete.length));
      const next = { ...prev };
      if (nextRows.length) {
        next[photoKey] = {
          photoKey,
          rows: nextRows,
        };
      } else {
        delete next[photoKey];
      }
      return next;
    });
  }
  async function createExtraSpread(variant: LayoutVariant) {
    if (!project || addingSpread) return;
    const nextLayoutKey = `group-layout-${PERSONAL_BASE_SPREADS + extraSpreadRows.length + 1}`;
    setAddingSpread(true);
    const storageKey = `extra-layout-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    const { data, error } = await supabase
      .from("layout_selections")
      .insert({
        project_id: project.id,
        scope_type: EXTRA_LAYOUT_SCOPE_TYPE,
        scope_key: activeScopeKey,
        layout_key: storageKey,
        slot_key: "meta",
        photo_name: variant,
        photo_src: "",
        photo_full_src: "",
      })
      .select("id, layout_key, photo_name")
      .single();
    setAddingSpread(false);
    if (error || !data?.id) {
      console.error("Ошибка добавления разворота:", error);
      alert("Не удалось добавить разворот");
      return;
    }
    setExtraSpreadRows((prev) =>
      sortExtraSpreadRows([
        ...prev,
        {
          id: data.id,
          storageKey: data.layout_key || storageKey,
          variant: normalizeLayoutVariant(data.photo_name),
        },
      ])
    );
    setIsSpreadPickerOpen(false);
    setLayoutVariantTargetKey(null);
    setPendingFocusLayoutKey(nextLayoutKey);
  }
  function handleAddGroupSpread() {
    setIsSpreadPickerOpen(true);
  }
  function openFolder(path: string) {
    if (typeof window === "undefined") return;
    router.push(`${window.location.pathname}?folder=${encodeURIComponent(path)}`);
  }
  function goBackToFolders() {
    if (typeof window === "undefined") return;
    router.push(window.location.pathname);
  }
  function makeRandomPublicLinkToken(length = 20) {
    const alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    if (typeof window !== "undefined" && window.crypto?.getRandomValues) {
      const bytes = new Uint8Array(length);
      window.crypto.getRandomValues(bytes);
      return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
    }
    return Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  }
  async function sha256Hex(value: string) {
    if (typeof window === "undefined" || !window.crypto?.subtle) {
      throw new Error("Не удалось создать хеш ссылки");
    }
    const encoded = new TextEncoder().encode(value);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }
  async function copyTextToClipboard(value: string) {
    if (typeof window === "undefined") return;
    const textarea = document.createElement("textarea");
    textarea.value = value;
    textarea.setAttribute("readonly", "true");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    textarea.style.left = "-9999px";
    textarea.style.top = "0";
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, textarea.value.length);
    let success = false;
    try {
      success = document.execCommand("copy");
    } catch {
      success = false;
    }
    document.body.removeChild(textarea);
    if (success) {
      return;
    }
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return;
    }
    throw new Error("Не удалось скопировать текст");
  }
  async function loadAllFolderSelectionDone(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("scope_key")
      .eq("project_id", projectId)
      .eq("scope_type", GROUP_DONE_SCOPE_TYPE)
      .eq("layout_key", GROUP_DONE_LAYOUT_KEY)
      .eq("slot_key", GROUP_DONE_SLOT_KEY);
    if (error) {
      console.error("Ошибка загрузки статусов папок детей:", error);
      setFolderDoneMap({});
      return;
    }
    const nextMap: Record<string, boolean> = {};
    for (const item of Array.isArray(data) ? data : []) {
      const scopeKey = String((item as { scope_key?: string | null }).scope_key || "");
      if (!scopeKey || scopeKey === "main") continue;
      nextMap[scopeKey] = true;
    }
    setFolderDoneMap(nextMap);
  }
async function getOrCreateFolderPublicLink(folder: FolderItem) {
  if (typeof window === "undefined") {
    throw new Error("Окно браузера недоступно");
  }

  const currentProject = project;
  if (!currentProject?.id || !currentProject.slug) {
    throw new Error("Проект ещё не загружен");
  }

  const childId = String(folder.path || folder.name || "").trim();
  if (!childId) {
    throw new Error("Не удалось определить папку ребёнка");
  }

  const childSlug = String(folder.name || childId)
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^0-9a-zа-я]+/g, "");

  const pinValue = String(currentProject.personal_public_pin || "").trim();
  const expectedPinEnabled = Boolean(pinValue);

  const { data: existingRows, error: existingError } = await supabase
    .from("public_links")
    .select("token, pin_enabled, pin_hash, pin_hint")
    .eq("project_id", currentProject.id)
    .eq("child_id", childId)
    .eq("is_active", true)
    .limit(1);

  if (existingError) {
    throw existingError;
  }

  const existingRow =
    Array.isArray(existingRows) && existingRows.length > 0 ? existingRows[0] : null;

  if (existingRow?.token) {
    return `${window.location.origin}/open/${encodeURIComponent(existingRow.token)}`;
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const token = makeRandomPublicLinkToken(20);
    const pinHash = expectedPinEnabled
      ? await sha256Hex(`${token}::${pinValue}`)
      : null;

    const { error: insertError } = await supabase.from("public_links").insert({
      token,
      project_id: currentProject.id,
      project_code: currentProject.slug,
      child_id: childId,
      is_active: true,
      pin_enabled: expectedPinEnabled,
      pin_hash: pinHash,
      pin_hint: "",
    });

    if (!insertError) {
      return `${window.location.origin}/open/${encodeURIComponent(token)}`;
    }

    const insertCode = String((insertError as { code?: string | null })?.code || "");

    if (insertCode === "23502") {
      const { error: legacyInsertError } = await supabase.from("public_links").insert({
        token,
        project_id: currentProject.id,
        project_code: currentProject.slug,
        child_id: childId,
        child_slug: childSlug,
        section: "personal",
        is_active: true,
        pin_enabled: expectedPinEnabled,
        pin_hash: pinHash,
        pin_hint: "",
      });

      if (!legacyInsertError) {
        return `${window.location.origin}/open/${encodeURIComponent(token)}`;
      }
    }

    const { data: retryRows } = await supabase
      .from("public_links")
      .select("token")
      .eq("project_id", currentProject.id)
      .eq("child_id", childId)
      .eq("is_active", true)
      .limit(1);

    const retryRow =
      Array.isArray(retryRows) && retryRows.length > 0 ? retryRows[0] : null;

    if (retryRow?.token) {
      return `${window.location.origin}/open/${encodeURIComponent(retryRow.token)}`;
    }

    const message = String(insertError.message || "").toLowerCase();
    const isDuplicateError =
      message.includes("duplicate") ||
      message.includes("unique") ||
      message.includes("already exists");

    if (!isDuplicateError || attempt === 4) {
      throw insertError;
    }
  }

  throw new Error("Упс, ошибочка)");
}
  async function copyFolderLink(folder: FolderItem) {
    if (typeof window === "undefined") return;
    const childName = getCleanChildDisplayName(folder.path || folder.name || "");
    try {
      const link = await getOrCreateFolderPublicLink(folder);
      const pinText = project?.personal_public_pin
        ? `Пин-код ${project.personal_public_pin}`
        : "Пин-код не нужен";
      const textToCopy = `${childName}
${link}
${pinText}`;
      await copyTextToClipboard(textToCopy);
      setCopiedFolderPath(folder.path);
      window.setTimeout(() => {
        setCopiedFolderPath((prev) => (prev === folder.path ? "" : prev));
      }, 1500);
    } catch (error) {
      console.error("Ошибка копирования ссылки на папку:", error);
      alert("Не удалось скопировать ссылку");
    }
  }
  useEffect(() => {
    async function loadProject() {
      setAccessErrorText("");

      const { data, error } = await supabase
        .from("projects")
        .select(
          "id, slug, title, personal_photos_link, favorite_photos, personal_public_pin"
        )
        .eq("slug", slug)
        .single();

      if (error) {
        console.error("Ошибка проекта:", error);
        setAccessErrorText("Ссылка недействительна");
        setLoading(false);
        return;
      }

      const prepared = {
        ...(data as ProjectItem),
        favorite_photos: Array.isArray((data as any)?.favorite_photos)
          ? ((data as any).favorite_photos as string[])
          : [],
      };

      initialGroupSpreadsRef.current = folderPath ? PERSONAL_BASE_SPREADS : 0;
      initialLayoutCountRef.current = folderPath ? PERSONAL_BASE_SPREADS : 0;

      favoritesLoadedRef.current = false;
      favoriteSeedIdsRef.current = [];

      setProject(prepared);
      setFavoriteIds([]);
      setLoading(false);

      if (!folderPath) {
        setSelections({});
        setPrintSelections({});
        setExtraSpreadRows([]);
        setLayoutVariantRows({});
        setLayoutOrderKeys([]);
        setFavoriteIds([]);
        setGroupSelectionDone(false);
        await Promise.all([
          loadFolders(prepared.personal_photos_link),
          loadAllFolderSelectionDone(prepared.id),
        ]);
      } else {
        await Promise.all([
          loadSelections(prepared.id),
          loadExtraSpreads(prepared.id),
          loadLayoutVariants(prepared.id),
          loadLayoutOrder(prepared.id),
          loadPrintSelections(prepared.id),
          loadFavorites(prepared.id, []),
          loadGroupSelectionDone(prepared.id),
          loadPhotos(prepared.personal_photos_link, folderPath),
        ]);
      }
    }

    loadProject();
  }, [slug, folderPath]);
  useEffect(() => {
    if (!project?.id) return;
    if (!favoritesLoadedRef.current) return;
    if (photos.length === 0) return;
    const seedFavorites = favoriteSeedIdsRef.current;
    if (seedFavorites.length === 0) return;
    const migrated = uniqueStrings(
      seedFavorites
        .map((item) => resolveLegacyFavoriteToPhotoKey(item) || item)
        .filter((item): item is string => Boolean(item))
    );
    favoriteSeedIdsRef.current = [];
    if (arraysEqual(migrated, favoriteIds)) {
      void syncProjectFavoriteBackup(project.id, migrated);
      return;
    }
    setFavoriteIds(migrated);
    void replaceFavoriteRows(project.id, migrated);
  }, [project?.id, photos, photosByKey, photosByName, favoriteIds]);
  useEffect(() => {
    if (!project?.id || photos.length === 0 || Object.keys(selections).length === 0)
      return;
    const rowsToRepair = Object.values(selections)
      .map((item) => {
        const resolved = resolvePhotoFromSelection(item);
        if (!resolved) return null;
        const stableKey = resolved.photoKey;
        if (
          item.photo_src === stableKey &&
          item.photo_full_src === stableKey
        ) {
          return null;
        }
        return {
          id: item.id,
          layoutKey: item.layout_key,
          slotKey: item.slot_key,
          photoKey: stableKey,
        };
      })
      .filter(
        (
          item
        ): item is {
          id: string;
          layoutKey: string;
          slotKey: string;
          photoKey: string;
        } => Boolean(item)
      );
    if (rowsToRepair.length === 0) return;
    let cancelled = false;
    async function repairRows() {
      try {
        await Promise.all(
          rowsToRepair.map((row) =>
            supabase
              .from("layout_selections")
              .update({
                photo_src: row.photoKey,
                photo_full_src: row.photoKey,
              })
              .eq("id", row.id)
          )
        );
        if (cancelled) return;
        setSelections((prev) => {
          const next = { ...prev };
          for (const row of rowsToRepair) {
            const selectionKey = getSelectionKey(row.layoutKey, row.slotKey);
            const current = next[selectionKey];
            if (!current) continue;
            next[selectionKey] = {
              ...current,
              photo_src: row.photoKey,
              photo_full_src: row.photoKey,
            };
          }
          return next;
        });
      } catch (error) {
        console.error("Ошибка ремонта старых сохранений:", error);
      }
    }
    repairRows();
    return () => {
      cancelled = true;
    };
  }, [project?.id, selections, photosByKey, photosByName, photos.length]);
  useEffect(() => {
    if (!project?.id) return;
    const channel = supabase
      .channel(`group-live-${project.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "layout_selections",
          filter: `project_id=eq.${project.id}`,
        },
        (payload) => {
          const row = ((payload.new || payload.old) ?? {}) as Partial<SelectionRow> & {
            scope_type?: string;
            scope_key?: string;
            id?: string;
          };
          if (row.scope_type === EXTRA_LAYOUT_SCOPE_TYPE && row.scope_key === activeScopeKey) {
            const rowId = row.id || "";
            if (!rowId) return;
            const nextRow: ExtraSpreadRow = {
              id: rowId,
              storageKey: row.layout_key || rowId,
              variant: normalizeLayoutVariant(row.photo_name),
            };
            setExtraSpreadRows((prev) => {
              if (payload.eventType === "DELETE") {
                return prev.filter((item) => item.id !== rowId);
              }
              const filtered = prev.filter((item) => item.id !== rowId);
              return sortExtraSpreadRows([...filtered, nextRow]);
            });
            return;
          }
          if (row.scope_type === GROUP_VARIANT_SCOPE_TYPE && row.scope_key === activeScopeKey) {
            const layoutKey = row.layout_key || "";
            if (!layoutKey) return;
            setLayoutVariantRows((prev) => {
              if (payload.eventType === "DELETE") {
                const next = { ...prev };
                delete next[layoutKey];
                return next;
              }
              return {
                ...prev,
                [layoutKey]: normalizeLayoutVariant(row.photo_name),
              };
            });
            return;
          }
          if (row.scope_type === GROUP_ORDER_SCOPE_TYPE && row.scope_key === activeScopeKey) {
            setLayoutOrderKeys((prev) => {
              const current = [...prev];
              if (payload.eventType === "DELETE") {
                return current.filter((item) => item !== (row.layout_key || ""));
              }
              const layoutKey = row.layout_key || "";
              if (!layoutKey) return current;
              const without = current.filter((item) => item !== layoutKey);
              const insertIndex = Math.max(0, Number(String(row.slot_key || "1")) - 1);
              without.splice(insertIndex, 0, layoutKey);
              return without;
            });
            return;
          }
          if (row.scope_type === GROUP_DONE_SCOPE_TYPE && row.scope_key === activeScopeKey) {
            if (
              row.layout_key !== GROUP_DONE_LAYOUT_KEY ||
              row.slot_key !== GROUP_DONE_SLOT_KEY
            ) {
              return;
            }
            setGroupSelectionDone(payload.eventType !== "DELETE");
            return;
          }
          if (row.scope_type === FAVORITE_SCOPE_TYPE && row.scope_key === activeScopeKey) {
            const favoriteKey =
              row.photo_full_src || row.photo_src || row.layout_key || "";
            if (!favoriteKey) return;
            favoriteSeedIdsRef.current = [];
            setFavoriteIds((prev) => {
              if (payload.eventType === "DELETE") {
                return prev.filter((item) => item !== favoriteKey);
              }
              if (prev.includes(favoriteKey)) {
                return prev;
              }
              return [...prev, favoriteKey];
            });
            return;
          }
          if (row.scope_type === PRINT_20X30_SCOPE_TYPE && row.scope_key === activeScopeKey) {
            const printKey = row.photo_full_src || row.photo_src || row.layout_key || "";
            if (!printKey) return;
            setPrintSelections((prev) => {
              const currentRows = prev[printKey]?.rows || [];
              const incomingRow: SelectionRow = {
                id: row.id || `${printKey}-${Date.now()}`,
                layout_key: row.layout_key || printKey,
                slot_key: row.slot_key || "print",
                photo_name: row.photo_name || "",
                photo_src: row.photo_src || printKey,
                photo_full_src: row.photo_full_src || printKey,
              };
              const next = { ...prev };
              if (payload.eventType === "DELETE") {
                const nextRows = row.id
                  ? currentRows.filter((item) => item.id !== row.id)
                  : currentRows.slice(0, Math.max(0, currentRows.length - 1));
                if (nextRows.length) {
                  next[printKey] = {
                    photoKey: printKey,
                    rows: nextRows,
                  };
                } else {
                  delete next[printKey];
                }
                return next;
              }
              const existingIndex = currentRows.findIndex((item) => item.id === incomingRow.id);
              const nextRows =
                existingIndex >= 0
                  ? currentRows.map((item, index) => (index === existingIndex ? incomingRow : item))
                  : [...currentRows, incomingRow];
              next[printKey] = {
                photoKey: printKey,
                rows: nextRows,
              };
              return next;
            });
            return;
          }
          if (row.scope_type !== "group" || row.scope_key !== activeScopeKey) {
            return;
          }
          const layoutKey = row.layout_key || "";
          const slotKey = row.slot_key || "";
          if (!layoutKey || !slotKey) return;
          const selectionKey = getSelectionKey(layoutKey, slotKey);
          setSelections((prev) => {
            const next = { ...prev };
            if (payload.eventType === "DELETE") {
              delete next[selectionKey];
              return next;
            }
            next[selectionKey] = {
              id: row.id || prev[selectionKey]?.id || `${layoutKey}-${slotKey}`,
              layout_key: layoutKey,
              slot_key: slotKey,
              photo_name: row.photo_name || "",
              photo_src: row.photo_src || "",
              photo_full_src: row.photo_full_src || "",
            };
            return next;
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "projects",
          filter: `id=eq.${project.id}`,
        },
        (payload) => {
          const row = (payload.new || {}) as Partial<ProjectItem> & {
            favorite_photos?: unknown;
            personal_public_pin?: string | null;
          };
          setProject((prev) =>
            prev
              ? {
                  ...prev,
                  favorite_photos:
                    row.favorite_photos !== undefined
                      ? Array.isArray(row.favorite_photos)
                        ? (row.favorite_photos as string[])
                        : []
                      : prev.favorite_photos,
                  personal_public_pin:
                    typeof row.personal_public_pin === "string" ||
                    row.personal_public_pin === null
                      ? row.personal_public_pin
                      : prev.personal_public_pin,
                }
              : prev
          );
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [project?.id]);
  useEffect(() => {
    setCurrentPage(1);
  }, [showFavoritesOnly, showUsedOnly, showPrintOnly, showHorizontalOnly, showVerticalOnly]);
  useEffect(() => {
    const maxPage = isMobileViewport ? mobileTotalPages : totalPages;
    if (currentPage > maxPage) {
      setCurrentPage(maxPage);
    }
  }, [currentPage, totalPages, mobileTotalPages, isMobileViewport]);
  useEffect(() => {
    if (currentPageRef.current === currentPage) {
      return;
    }
    currentPageRef.current = currentPage;
    const frame = window.requestAnimationFrame(() => {
      if (!galleryWrapRef.current) {
        return;
      }
      if (isMobileViewport) {
        galleryWrapRef.current.scrollTo({
          top: 0,
          behavior: "smooth",
        });
        return;
      }
      const stickyHeight = stickySectionRef.current?.offsetHeight || 0;
      const offset = stickyHeight + 18;
      const nextTop =
        galleryWrapRef.current.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({
        top: Math.max(0, nextTop),
        behavior: "smooth",
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [currentPage, isMobileViewport]);

  useEffect(() => {
    function handleWindowMouseMove(event: MouseEvent) {
      if (!layoutScrollPointerDownRef.current || !layoutsScrollRef.current) return;
      const diff = event.clientX - layoutScrollStartXRef.current;
      if (Math.abs(diff) > 6) {
        layoutScrollDidMoveRef.current = true;
        suppressLayoutClickRef.current = true;
      }
      if (!layoutScrollDidMoveRef.current) return;
      layoutsScrollRef.current.scrollLeft = layoutScrollStartLeftRef.current - diff;
      updateLayoutsScrollState();
    }
    function handleWindowMouseUp() {
      if (!layoutScrollPointerDownRef.current) return;
      finishLayoutsDragging();
    }
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, []);
  useEffect(() => {
    document.body.classList.toggle('layouts-dragging', isLayoutsDragging);
    document.body.style.cursor = isLayoutsDragging ? 'grabbing' : '';
    document.body.style.userSelect = isLayoutsDragging ? 'none' : '';
    return () => {
      document.body.classList.remove('layouts-dragging');
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isLayoutsDragging]);
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (viewerIndex === null || filteredPhotos.length === 0) return;
      if (event.key === "Escape") {
        setViewerIndex(null);
        setLayoutViewerKey(null);
      }
      if (layoutViewerKey) {
        if (event.key === "ArrowRight" && nextLayoutViewerKey) {
          setLayoutViewerKey(nextLayoutViewerKey);
        }
        if (event.key === "ArrowLeft" && prevLayoutViewerKey) {
          setLayoutViewerKey(prevLayoutViewerKey);
        }
      }
      if (event.key === "ArrowRight" && !layoutViewerKey) {
        setViewerIndex((prev) => {
          if (prev === null) return prev;
          return prev >= filteredPhotos.length - 1 ? 0 : prev + 1;
        });
      }
      if (event.key === "ArrowLeft" && !layoutViewerKey) {
        setViewerIndex((prev) => {
          if (prev === null) return prev;
          return prev <= 0 ? filteredPhotos.length - 1 : prev - 1;
        });
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [viewerIndex, filteredPhotos.length, layoutViewerKey, prevLayoutViewerKey, nextLayoutViewerKey, orderedLayouts]);
  useEffect(() => {
    updateLayoutsScrollState();
    const element = layoutsScrollRef.current;
    if (!element) return;
    const handleResize = () => updateLayoutsScrollState();
    const handleScroll = () => updateLayoutsScrollState();
    element.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);
    const raf = window.requestAnimationFrame(() => updateLayoutsScrollState());
    return () => {
      element.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
      window.cancelAnimationFrame(raf);
    };
  }, [layouts.length]);
  useEffect(() => {
    const element = galleryWrapRef.current;
    if (!element) return;
    const updateGalleryWidth = () => {
      setGalleryWidth(element.clientWidth);
    };
    updateGalleryWidth();
    const observer = new ResizeObserver(() => {
      updateGalleryWidth();
    });
    observer.observe(element);
    window.addEventListener("resize", updateGalleryWidth);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateGalleryWidth);
    };
  }, [currentPage, showFavoritesOnly, showPrintOnly, filteredPhotos.length]);
  useEffect(() => {
    const updateViewport = () => {
      setIsMobileViewport(window.innerWidth <= MOBILE_BREAKPOINT);
    };
    updateViewport();
    window.addEventListener("resize", updateViewport);
    return () => window.removeEventListener("resize", updateViewport);
  }, []);
  useEffect(() => {
    return () => {
      clearTouchDragHoldTimer();
    };
  }, []);
  useEffect(() => {
    initialGroupSpreadsRef.current = folderPath ? PERSONAL_BASE_SPREADS : 0;
    initialLayoutCountRef.current = folderPath ? PERSONAL_BASE_SPREADS : 0;
    setIsMobileLayoutsCollapsed(false);
  }, [folderPath]);
  useEffect(() => {
    if (mobileLayoutIndex > Math.max(0, mobileSlides.length - 1)) {
      setMobileLayoutIndex(Math.max(0, mobileSlides.length - 1));
    }
  }, [mobileLayoutIndex, mobileSlides.length]);
  useEffect(() => {
    if (!pendingFocusLayoutKey) return;
    const key = pendingFocusLayoutKey;
    const raf = window.requestAnimationFrame(() => {
      focusLayoutCard(key);
      setPendingFocusLayoutKey((current) => (current === key ? null : current));
    });
    return () => window.cancelAnimationFrame(raf);
  }, [pendingFocusLayoutKey, orderedLayouts, mobileSlides, isMobileViewport]);
  useEffect(() => {
    const container = mobilePageCarouselRef.current;
    if (!container) return;
    const activeButton = container.querySelector(`[data-mobile-page="${currentPage}"]`) as HTMLElement | null;
    activeButton?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [currentPage, isMobileViewport]);

  if (loading) {
    return (
      <main style={pageStyle}>
        <h1 style={{ marginTop: 0 }}>Загрузка...</h1>
      </main>
    );
  }
  if (accessErrorText) {
    return (
      <main style={pageStyle}>
        <h1 style={{ marginTop: 0 }}>{accessErrorText}</h1>
      </main>
    );
  }

  if (!project) {
    return (
      <main style={pageStyle}>
        <h1 style={{ marginTop: 0 }}>Раздел не найден</h1>
      </main>
    );
  }
  if (!folderPath) {
    return (
      <main style={pageStyle}>
        <div style={folderSectionStyle}>
          <div style={folderHeaderStyle}>
            <div style={folderTitleRowStyle}>
              <h1 style={{ margin: 0, fontSize: "32px" }}>Личные развороты</h1>
              {project.personal_public_pin ? (
                <div style={pinBadgeStyle}>Пин-код {project.personal_public_pin}</div>
              ) : null}
            </div>
            <div style={folderSubtitleStyle}>{project.title}</div>
          </div>
          {loadingFolders ? (
            <div style={emptyBlockStyle}>Загружаю папки детей...</div>
          ) : foldersErrorText ? (
            <div style={emptyBlockStyle}>{foldersErrorText}</div>
          ) : sortedFolders.length === 0 ? (
            <div style={emptyBlockStyle}>Папки детей не найдены</div>
          ) : (
            <div style={folderGridStyle}>
              {sortedFolders.map((folder) => {
                const childName = getCleanChildDisplayName(folder.path || folder.name || "");
                const isDone = Boolean(folderDoneMap[folder.path]);
                return (
                  <div
                    key={folder.path}
                    role="button"
                    tabIndex={0}
                    style={childFolderCardStyle(isDone)}
                    onClick={() => openFolder(folder.path)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        openFolder(folder.path);
                      }
                    }}
                  >
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        void copyFolderLink(folder);
                      }}
                      aria-label={copiedFolderPath === folder.path ? "Ссылка скопирована" : "Копировать ссылку"}
                      title={copiedFolderPath === folder.path ? "Скопировано" : "Копировать ссылку"}
                      style={childFolderCopyIconButtonStyle}
                    >
                      {copiedFolderPath === folder.path ? (
                        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
                          <path d="M5.5 12.5L9.5 16.5L18.5 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" aria-hidden="true">
                          <rect x="9" y="9" width="10" height="10" rx="2" stroke="currentColor" strokeWidth="1.8" />
                          <path d="M7 15H6C4.9 15 4 14.1 4 13V6C4 4.9 4.9 4 6 4H13C14.1 4 15 4.9 15 6V7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                    <div style={childFolderIconWrapStyle}>
                      <svg viewBox="0 0 24 24" width="56" height="56" fill="currentColor" aria-hidden="true">
                        <path d="M3 7.5C3 6.12 4.12 5 5.5 5H10l2 2H18.5C19.88 7 21 8.12 21 9.5v7C21 17.88 19.88 19 18.5 19h-13C4.12 19 3 17.88 3 16.5v-9Z" />
                      </svg>
                    </div>
                    <div style={childFolderNameStyle}>{childName}</div>
                    <div style={childFolderDoneTextStyle(isDone)}>
                      {isDone ? "Фото выбраны" : " "}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
    );
  }
  function getVariantPreviewSlots(variant: LayoutVariant) {
    if (
      pickerTargetLayout &&
      isFractionalFirstLayout(pickerTargetLayout) &&
      variant === "grid-4h"
    ) {
      return createQuarterSlots(getInitialQuarterCount());
    }
    return createExtraVariantSlots(variant);
  }
  function renderVariantPreview(variant: LayoutVariant) {
    const previewSlots = getVariantPreviewSlots(variant);
    return (
      <div style={pickerPreviewShellStyle}>
        {previewSlots.map((slot) => (
          <div
            key={`${variant}-${slot.slotKey}`}
            style={{
              ...pickerPreviewSlotStyle(slot.orientation),
              gridArea: slot.area,
            }}
          />
        ))}
      </div>
    );
  }
  function renderLayout(
    layout: GroupLayout,
    large = false,
    readonly = false
  ) {
    const isCoverLayout = layout.key === COVER_LAYOUT_KEY;
    const isVignetteLayout = layout.key === VIGNETTE_LAYOUT_KEY;
    const useVignetteAspect = isVignetteLayout && !(folderPath && isMobileViewport && !large);
    return (
      <div style={layoutShellStyle(large, useVignetteAspect)}>
        {layout.slots.map((slot) => {
          const key = getSelectionKey(layout.key, slot.slotKey);
          const selected = selections[key];
          const resolvedSelectedPhoto = resolvePhotoFromSelection(selected);
          const isActive =
            !readonly &&
            activeSlot?.layoutKey === layout.key &&
            activeSlot?.slotKey === slot.slotKey;
          const isDragOver =
            !readonly &&
            dragOverSlotKey === getDragSlotKey(layout.key, slot.slotKey);
          return (
            <div
              key={slot.slotKey}
              data-stop-clear={readonly ? undefined : "true"}
              onDragOver={
                readonly
                  ? undefined
                  : (event) => handleSlotDragOver(event, layout.key, slot.slotKey)
              }
              onDragLeave={
                readonly ? undefined : () => handleSlotDragLeave(layout.key, slot.slotKey)
              }
              onDrop={
                readonly ? undefined : (event) => handleSlotDrop(event, layout.key, slot.slotKey)
              }
              data-drop-slot-key={readonly ? undefined : "true"}
              data-layout-key={readonly ? undefined : layout.key}
              data-slot-key={readonly ? undefined : slot.slotKey}
              style={{
                ...layoutSlotStyle(isActive, large, isDragOver),
                gridArea: slot.area,
              }}
            >
              {selected ? (
                <>
                  {resolvedSelectedPhoto ? (
                    <img
                      src={buildImageUrl(
                        large
                          ? resolvedSelectedPhoto.fullSrc || resolvedSelectedPhoto.src
                          : resolvedSelectedPhoto.src
                      )}
                      alt={selected.photo_name}
                      style={layoutSlotImageStyle}
                    />
                  ) : loadingPhotos ? null : (
                    <div
                      style={{
                        padding: "10px",
                        textAlign: "center",
                        color: "rgba(255,255,255,0.65)",
                        fontSize: large ? "14px" : "12px",
                        lineHeight: 1.4,
                      }}
                    >
                      <div>Фото не найдено</div>
                      <div style={{ marginTop: "6px", opacity: 0.7 }}>
                        {selected.photo_name}
                      </div>
                    </div>
                  )}
                  {!readonly && (
                    <div style={slotButtonsWrapStyle}>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removePhotoFromSlot(layout.key, slot.slotKey);
                        }}
                        style={deleteIconButtonStyle}
                        title="Удалить фото"
                      >
                        <TrashGlyph />
                      </button>
                    </div>
                  )}
                </>
              ) : readonly ? null : (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveSlot({
                      layoutKey: layout.key,
                      slotKey: slot.slotKey,
                    });
                  }}
                  onMouseEnter={() => !large && setLayoutPlusHoverKey(layout.key)}
                  onMouseLeave={() => !large && setLayoutPlusHoverKey(null)}
                  style={plusButtonStyle(isActive, large)}
                  title="Добавить фото"
                >
                  +
                </button>
              )}
              {isCoverLayout && (
                <div style={slotPlainLabelStyle(large)}>
                  {slot.slotKey === "cover-front"
                    ? "Передняя обложка"
                    : "Задняя обложка"}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }
  function renderPrintFolderCard() {
    const printCountLabel = formatPrintUnits(printTotalCount);
    const hasPrintPhotos = printFolderPreviewItems.length > 0;
    const showPreview = hasPrintPhotos && isPrintFolderHovered;
    return (
      <div
        data-stop-clear="true"
        data-print-drop-zone="true"
        style={printFolderCardStyle(isPrintFolderHovered, isPrintFolderDragOver)}
        onClick={(event) => {
          if (suppressLayoutClickRef.current || layoutScrollDidMoveRef.current || isLayoutsDragging) {
            event.preventDefault();
            return;
          }
          setIsPrintFolderOpen(true);
        }}
        onMouseEnter={() => setIsPrintFolderHovered(true)}
        onMouseLeave={() => setIsPrintFolderHovered(false)}
        onDragOver={handlePrintFolderDragOver}
        onDragLeave={handlePrintFolderDragLeave}
        onDrop={handlePrintFolderDrop}
      >
        <div style={smallLayoutTitleStyle}>Фото на печать 20х30</div>
        <div style={printFolderFrameStyle(isPrintFolderDragOver)}>
          {showPreview && (
            <div style={printFolderPreviewLayerStyle}>
              <div style={printFolderPreviewGridStyle(printFolderPreviewItems.length)}>
                {printFolderPreviewItems.map((item) => (
                  <div key={item.photoKey} style={printFolderPreviewThumbStyle}>
                    <img
                      src={buildImageUrl(item.photo.src)}
                      alt={item.photo.name}
                      style={printFolderPreviewImageStyle}
                    />
                    <div style={printFolderPreviewCountBadgeStyle}>{formatPrintUnits(item.count)}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div style={printFolderCenterIconStyle(showPreview)}>
            <FolderGlyph active={false} filled={hasPrintPhotos} />
          </div>
          {!showPreview && (
            <div style={printFolderHintStyle}>
              {hasPrintPhotos
                ? "Наведи, чтобы посмотреть"
                : "Перетащи фото или нажми на принтер"}
            </div>
          )}
          <div style={printFolderCountStyle}>{printCountLabel}</div>
        </div>
      </div>
    );
  }
  function scrollToMobileLayout(index: number) {
    const container = mobileLayoutsScrollRef.current;
    if (!container) return;
    const slideWidth = container.clientWidth;
    container.scrollTo({
      left: Math.max(0, index * slideWidth),
      behavior: "smooth",
    });
  }
  function focusLayoutCard(layoutKey: string) {
    if (!layoutKey) return;
    if (isMobileViewport) {
      const nextIndex = mobileSlides.findIndex(
        (slide) => slide.kind === "layout" && slide.key === layoutKey
      );
      if (nextIndex >= 0) {
        setMobileLayoutIndex(nextIndex);
        window.requestAnimationFrame(() => {
          scrollToMobileLayout(nextIndex);
        });
      }
      return;
    }
    const element = layoutCardRefs.current[layoutKey];
    if (!element) return;
    element.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }
  function handleMobileLayoutsScroll() {
    const container = mobileLayoutsScrollRef.current;
    if (!container) return;
    const slideWidth = container.clientWidth || 1;
    const nextIndex = Math.round(container.scrollLeft / slideWidth);
    setMobileLayoutIndex(nextIndex);
  }
  function goToPrevViewerPhoto() {
    setViewerIndex((prev) => {
      if (prev === null || filteredPhotos.length === 0) return prev;
      return prev <= 0 ? filteredPhotos.length - 1 : prev - 1;
    });
  }
  function goToNextViewerPhoto() {
    setViewerIndex((prev) => {
      if (prev === null || filteredPhotos.length === 0) return prev;
      return prev >= filteredPhotos.length - 1 ? 0 : prev + 1;
    });
  }
  function goToPrevLayoutViewer() {
    if (prevLayoutViewerKey) {
      setLayoutViewerKey(prevLayoutViewerKey);
    }
  }
  function goToNextLayoutViewer() {
    if (nextLayoutViewerKey) {
      setLayoutViewerKey(nextLayoutViewerKey);
    }
  }
  function handleViewerTouchStart(clientX: number) {
    viewerTouchStartXRef.current = clientX;
  }
  function handleViewerTouchEnd(clientX: number) {
    const startX = viewerTouchStartXRef.current;
    viewerTouchStartXRef.current = null;
    if (startX === null) return;
    const deltaX = clientX - startX;
    if (Math.abs(deltaX) < 40) return;
    if (deltaX > 0) {
      goToPrevViewerPhoto();
    } else {
      goToNextViewerPhoto();
    }
  }
  function handleLayoutViewerTouchStart(clientX: number) {
    layoutViewerTouchStartXRef.current = clientX;
  }
  function handleLayoutViewerTouchEnd(clientX: number) {
    const startX = layoutViewerTouchStartXRef.current;
    layoutViewerTouchStartXRef.current = null;
    if (startX === null) return;
    const deltaX = clientX - startX;
    if (Math.abs(deltaX) < 40) return;
    if (deltaX > 0) {
      goToPrevLayoutViewer();
    } else {
      goToNextLayoutViewer();
    }
  }
  function renderMobilePrintFolderCard() {
    const hasPrintPhotos = printTotalCount > 0;
    return (
      <button
        type="button"
        data-stop-clear="true"
        data-print-drop-zone="true"
        onClick={() => setIsPrintFolderOpen(true)}
        style={mobilePrintFolderCardStyle}
      >
        <div style={mobileLayoutTitleStyle}>Фото на печать 20х30</div>
        <div style={mobilePrintFolderFrameStyle}>
          <div style={mobilePrintFolderEmptyStyle}>
            <FolderGlyph active={false} filled={hasPrintPhotos} />
            <div style={mobilePrintFolderHintTextStyle}>
              {hasPrintPhotos ? "Нажми, чтобы открыть папку" : "Папка пока пустая"}
            </div>
          </div>
          <div style={mobilePrintFolderCountTextStyle}>{formatPrintUnits(printTotalCount)}</div>
        </div>
      </button>
    );
  }
  if (folderPath && isMobileViewport) {
    return (
      <main style={mobilePageStyle} onClick={handlePageBackgroundClick}>
        <div ref={stickySectionRef} style={mobileStickyWrapStyle}>
          <div style={mobileChildTitleStyle}>{childDisplayName || "Личные развороты"}</div>
          {!isMobileLayoutsCollapsed && (
            <div style={mobileTopSectionStyle}>
              <div style={mobileTopSectionBodyStyle}>
                <div
                  ref={mobileLayoutsScrollRef}
                  style={mobileLayoutsViewportStyle}
                  onScroll={handleMobileLayoutsScroll}
                  data-layout-scroll="true"
                >
                  {mobileSlides.map((slide) => {
                    if (slide.kind === "layout") {
                      const layout = slide.layout;
                      const layoutIndex = orderedLayouts.findIndex((item) => item.key === layout.key);
                      const isGold = layout.isExtra || isGoldPosition(layoutIndex);
                      return (
                        <div key={slide.key} style={mobileLayoutSlideStyle} data-stop-clear="true">
                          <div style={mobileLayoutCardOuterStyle}>
                            {canDeleteLayout(layout) && (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  handleDeleteGroupSpread(layout);
                                }}
                                style={mobileDeleteSpreadButtonStyle}
                                title="Удалить разворот"
                              >
                                <TrashGlyph />
                              </button>
                            )}
                            {canReplaceLayout(layout) && (
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  if (layout.key === COVER_LAYOUT_KEY) {
                                    replaceLayoutVariant(
                                      layout,
                                      layout.variant === "cover-back-2h" ? "cover-back-v" : "cover-back-2h"
                                    );
                                    return;
                                  }
                                  if (isFractionalFirstLayout(layout)) {
                                    openReplaceLayoutPicker(layout.key);
                                    return;
                                  }
                                  replaceLayoutVariant(layout, getNextPersonalSpreadVariant(layout.variant));
                                }}
                                style={mobileLayoutChangeButtonStyle}
                                title={layout.key === COVER_LAYOUT_KEY ? "Сменить заднюю обложку" : "Сменить комбинацию"}
                              >
                                ↻
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleLayoutCardClick(layout.key)}
                              style={mobileLayoutCardButtonStyle(isGold, layout.key === VIGNETTE_LAYOUT_KEY)}
                            >
                              <div style={mobileLayoutTitleStyle}>{layout.title}</div>
                              {renderLayout(layout, false)}
                            </button>
                          </div>
                        </div>
                      );
                    }
                    if (slide.kind === "print") {
                      return (
                        <div key={slide.key} style={mobileLayoutSlideStyle} data-stop-clear="true">
                          {renderMobilePrintFolderCard()}
                        </div>
                      );
                    }
                    if (slide.kind === "add") {
                      return (
                        <div key={slide.key} style={mobileLayoutSlideStyle} data-stop-clear="true">
                          <div style={mobileAddSlideCardStyle}>
                            <button
                              type="button"
                              onClick={() => {
                                setLayoutVariantTargetKey(null);
                                handleAddGroupSpread();
                              }}
                              disabled={addingSpread}
                              style={mobileAddSpreadButtonStyle}
                              title="Добавить разворот"
                            >
                              <span style={{ fontSize: "34px", lineHeight: 1 }}>+</span>
                              <span>{addingSpread ? "Добавляю..." : "Добавить разворот"}</span>
                            </button>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  })}
                </div>
              </div>
            </div>
          )}
          <div style={mobileToggleRowWrapStyle}>
            <button
              onClick={() => setShowFavoritesOnly((prev) => !prev)}
              style={mobileToggleCardStyle}
              title="Показать только избранное"
            >
              <span style={mobileToggleTextStyle}>Избранное</span>
              <span style={compactToggleTrackStyle(showFavoritesOnly)}><span style={compactToggleThumbStyle(showFavoritesOnly)} /></span>
            </button>
            <button
              onClick={toggleGroupSelectionDone}
              disabled={!groupSelectionDone && !canEnableGroupDone}
              style={{
                ...mobileToggleCardStyle,
                opacity: !groupSelectionDone && !canEnableGroupDone ? 0.45 : 1,
                cursor: !groupSelectionDone && !canEnableGroupDone ? "not-allowed" : "pointer",
              }}
              title={
                !groupSelectionDone && !canEnableGroupDone
                  ? groupDoneEnableReason || "Сначала заполни обязательные фото"
                  : "Отметить, что выбор сделан"
              }
            >
              <span style={mobileToggleTextStyle}>Выбор сделан</span>
              <span style={compactToggleTrackStyle(groupSelectionDone)}><span style={compactToggleThumbStyle(groupSelectionDone)} /></span>
            </button>
            <button
              type="button"
              data-stop-clear="true"
              onClick={(event) => {
                event.stopPropagation();
                setIsMobileLayoutsCollapsed((prev) => !prev);
              }}
              style={mobileCollapseButtonStyle(isMobileLayoutsCollapsed)}
              title={isMobileLayoutsCollapsed ? "Развернуть макеты" : "Свернуть макеты"}
              aria-label={isMobileLayoutsCollapsed ? "Развернуть макеты" : "Свернуть макеты"}
            >
              <span style={mobileCollapseIconStyle(isMobileLayoutsCollapsed)} />
            </button>
          </div>
        </div>
        <div
          ref={galleryWrapRef}
          style={
            touchDragState
              ? { ...mobilePhotosSectionStyle, overflowY: "hidden", touchAction: "none" }
              : mobilePhotosSectionStyle
          }
        >
          {photosError && <div style={mobileErrorStyle}>{photosError}</div>}
          {loadingPhotos ? (
            <div style={emptyBlockStyle}>Загружаю фото...</div>
          ) : filteredPhotos.length === 0 ? (
            <div style={emptyBlockStyle}>
              {showPrintOnly
                ? "В печати пока пусто"
                : showFavoritesOnly
                ? "В избранном пока пусто"
                : "Фото не найдены"}
            </div>
          ) : (
            <div style={mobilePhotosGridStyle}>
              {mobilePagePhotos.map(({ photo, globalIndex }) => {
                const isUsed = usedPhotoIds.has(photo.photoKey);
                const canAssignToActiveSlot = activeSlot
                  ? canPlacePhotoInSlot(photo, activeSlot.layoutKey, activeSlot.slotKey).allowed
                  : true;
                const orientation = getPhotoOrientation(photo);
                return (
                  <div
                    key={photo.photoKey}
                    data-stop-clear="true"
                    draggable
                    onDragStart={(event) => handlePhotoDragStart(event, photo)}
                    onDragEnd={handlePhotoDragEnd}
                    onTouchStart={(event) => handlePhotoTouchStart(event, photo)}
                    onTouchMove={(event) => handlePhotoTouchMove(event, photo)}
                    onTouchEnd={handlePhotoTouchEnd}
                    onTouchCancel={handlePhotoTouchCancel}
                    style={mobilePhotoCardStyle(isUsed, draggedPhotoKey === photo.photoKey, orientation)}
                  >
                    <div style={photoInnerStyle}>
                      {activeSlot && (
                        <button
                          onClick={() => assignPhotoToSlot(photo)}
                          disabled={!canAssignToActiveSlot}
                          style={mobilePhotoAssignButtonStyle(!canAssignToActiveSlot)}
                          title={canAssignToActiveSlot ? "Добавить в макет" : "Это фото сюда нельзя вставить"}
                        >
                          +
                        </button>
                      )}
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          addPhotoToPrintFolder(photo);
                        }}
                        onContextMenu={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          removePhotoFromPrintFolder(photo.photoKey);
                        }}
                        style={printPhotoButtonStyle(printPhotoIds.has(photo.photoKey), orientation === "vertical")}
                        title={printPhotoIds.has(photo.photoKey) ? `Печать 20х30: ${formatPrintUnits(getPrintPhotoCount(photo.photoKey))}. ЛКМ добавляет, ПКМ убирает` : "ЛКМ - добавить в печать 20х30, ПКМ - убрать"}
                      >
                        <PrinterGlyph active={printPhotoIds.has(photo.photoKey)} />
                      </button>
                      <button
                        onClick={() => toggleFavorite(photo)}
                        style={mobileHeartButtonStyle(isFavorite(photo))}
                        title={isFavorite(photo) ? "Убрать из избранного" : "Добавить в избранное"}
                      >
                        {isFavorite(photo) ? "♥" : "♡"}
                      </button>
                      <img
                        src={buildImageUrl(photo.src)}
                        alt={photo.name}
                        loading="lazy"
                        onLoad={(event) => handlePhotoLoad(photo.photoKey, event)}
                        onClick={() => {
                          if (suppressPhotoOpenRef.current) return;
                          setViewerIndex(globalIndex);
                        }}
                        style={mobilePhotoImageStyle}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {mobileTotalPages > 1 && (
            <div style={mobilePagerDockStyle}>
              <button
                onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                style={mobilePagerArrowStyle(currentPage === 1)}
              >
                ←
              </button>
              <div
                ref={mobilePageCarouselRef}
                style={mobilePageCarouselStyle}
                data-mobile-page-carousel="true"
              >
                {mobilePageNumbers.map((page) => (
                  <button
                    key={page}
                    data-mobile-page={page}
                    onClick={() => setCurrentPage(page)}
                    style={mobilePagerNumberStyle(page === currentPage)}
                  >
                    {page}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setCurrentPage((prev) => Math.min(mobileTotalPages, prev + 1))}
                disabled={currentPage === mobileTotalPages}
                style={mobilePagerArrowStyle(currentPage === mobileTotalPages)}
              >
                →
              </button>
            </div>
          )}
        </div>
        {viewerPhoto && !layoutViewer && (
          <div onClick={() => setViewerIndex(null)} style={viewerOverlayStyle}>
            <div
              onTouchStart={(event) => handleViewerTouchStart(event.changedTouches[0]?.clientX ?? 0)}
              onTouchEnd={(event) => handleViewerTouchEnd(event.changedTouches[0]?.clientX ?? 0)}
              style={viewerContentStyle}
            >
              <div onClick={(e) => e.stopPropagation()} style={viewerImageWrapStyle}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleFavorite(viewerPhoto);
                  }}
                  style={viewerImageHeartStyle(isFavorite(viewerPhoto))}
                  title={isFavorite(viewerPhoto) ? "Убрать из избранного" : "Добавить в избранное"}
                >
                  {isFavorite(viewerPhoto) ? "♥" : "♡"}
                </button>
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    addPhotoToPrintFolder(viewerPhoto);
                  }}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    removePhotoFromPrintFolder(viewerPhoto.photoKey);
                  }}
                  style={viewerImagePrintStyle(printPhotoIds.has(viewerPhoto.photoKey))}
                  title={printPhotoIds.has(viewerPhoto.photoKey) ? `Печать 20х30: ${formatPrintUnits(getPrintPhotoCount(viewerPhoto.photoKey))}. ЛКМ добавляет, ПКМ убирает` : "ЛКМ - добавить в печать 20х30, ПКМ - убрать"}
                >
                  <PrinterGlyph active={printPhotoIds.has(viewerPhoto.photoKey)} />
                </button>
                <img
                  src={buildImageUrl(viewerPhoto.fullSrc || viewerPhoto.src)}
                  alt={viewerPhoto.name}
                  style={viewerImageStyle}
                />
              </div>
            </div>
          </div>
        )}
        {layoutViewer && (
          <div onClick={() => setLayoutViewerKey(null)} style={viewerOverlayStyle}>
            <div
              onClick={(e) => e.stopPropagation()}
              onTouchStart={(event) => handleLayoutViewerTouchStart(event.changedTouches[0]?.clientX ?? 0)}
              onTouchEnd={(event) => handleLayoutViewerTouchEnd(event.changedTouches[0]?.clientX ?? 0)}
              style={layoutViewerContentStyle}
            >
              <div style={layoutViewerTitleStyle}>{layoutViewer.title}</div>
              <div style={layoutViewerFrameStyle}>{renderLayout(layoutViewer, true)}</div>
            </div>
          </div>
        )}
        {isPrintFolderOpen && (
          <div onClick={() => setIsPrintFolderOpen(false)} style={printFolderModalOverlayStyle}>
            <div onClick={(e) => e.stopPropagation()} style={mobilePrintFolderModalCardStyle}>
              <div style={printFolderModalHeaderStyle}>
                <div>
                  <div style={printFolderModalTitleStyle}>Фото на печать 20х30</div>
                  <div style={printFolderModalTextStyle}>
                    {printPhotos.length === 0
                      ? "Папка пока пустая. Добавь фото через значок принтера или перетаскиванием."
                      : `Добавлено ${formatPrintUnits(printTotalCount)}.`}
                  </div>
                </div>
              </div>
              {printPhotos.length === 0 ? (
                <div style={printFolderModalEmptyStyle}>Здесь будут фото для печати 20х30</div>
              ) : (
                <div style={mobilePrintFolderModalGridStyle}>
                  {printPhotos.map((item) => {
                    const photo = item.photo;
                    const isHovered = hoveredPrintPhotoKey === item.photoKey;
                    const orientation = getPhotoOrientation(photo);
                    return (
                      <div
                        key={item.photoKey}
                        style={mobilePrintModalThumbWrapStyle(orientation)}
                        onMouseEnter={() => setHoveredPrintPhotoKey(item.photoKey)}
                        onMouseLeave={() =>
                          setHoveredPrintPhotoKey((prev) => (prev === item.photoKey ? null : prev))
                        }
                      >
                        <img src={buildImageUrl(photo.src)} alt={photo.name} style={mobilePrintModalThumbImageStyle} />
                        <div style={printModalThumbCountBadgeStyle}>{formatPrintUnits(item.count)}</div>
                        {isHovered && (
                          <>
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                removePhotoFromPrintFolder(item.photoKey);
                              }}
                              style={printModalThumbDeleteButtonStyle}
                              title="Убрать один экземпляр из печати 20х30"
                            >
                              <TrashGlyph />
                            </button>
                            <button
                              onClick={(event) => {
                                event.stopPropagation();
                                addPhotoToPrintFolder(photo);
                              }}
                              style={printModalThumbAddButtonStyle}
                              title="Добавить ещё один экземпляр в печать 20х30"
                            >
                              +
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              <div style={printFolderModalFooterStyle}>
                <button onClick={() => setIsPrintFolderOpen(false)} style={printFolderModalCloseButtonStyle}>
                  Закрыть
                </button>
              </div>
            </div>
          </div>
        )}
        {isSpreadPickerOpen && (
          <div onClick={() => { setIsSpreadPickerOpen(false); setLayoutVariantTargetKey(null); }} style={pickerOverlayStyle}>
            <div onClick={(e) => e.stopPropagation()} style={mobilePickerCardStyle}>
              <div style={mobilePickerTitleStyle}>
                {layoutVariantTargetKey ? "Выбери новую комбинацию - старые фото будут удалены" : "Выбери комбинацию для нового разворота"}
              </div>
              <div style={mobilePickerGridStyle}>
                {pickerVariants.map((variant) => {
                  return (
                    <button
                      key={variant.id}
                      onClick={() => {
                        const targetLayout = layoutVariantTargetKey
                          ? orderedLayouts.find((item) => item.key === layoutVariantTargetKey) || null
                          : null;
                        if (targetLayout) {
                          replaceLayoutVariant(targetLayout, variant.id);
                          return;
                        }
                        createExtraSpread(variant.id);
                      }}
                      disabled={addingSpread}
                      style={mobilePickerOptionStyle}
                    >
                      {renderVariantPreview(variant.id)}
                    </button>
                  );
                })}
              </div>
              <button onClick={() => setIsSpreadPickerOpen(false)} style={pickerCloseButtonStyle}>Отмена</button>
            </div>
          </div>
        )}
        {isReorderModalOpen && (
          <div onClick={closeReorderModal} style={reorderModalOverlayStyle}>
            <div onClick={(e) => e.stopPropagation()} style={mobileReorderModalCardStyle}>
              <div style={reorderModalHeaderStyle}>
                <div>
                  <div style={reorderModalTitleStyle}>Изменить порядок разворотов</div>
                  <div style={reorderModalTextStyle}>Зажми разворот и перетащи. Перестановка видна сразу.</div>
                </div>
                <button onClick={handleReorderDone} style={reorderModalDoneButtonStyle}>Готово</button>
              </div>
              <div style={mobileReorderModalGridStyle}>
                {reorderModalLayouts.map((layout, index) => {
                  const isDragging = draggedLayoutKey === layout.key;
                  const isLocked = isFractionalFirstLayout(layout);
                  return (
                    <div
                      key={layout.key}
                      draggable={!isLocked}
                      onDragStart={(event) => handleReorderDragStart(event, layout.key)}
                      onDragOver={(event) => handleReorderDragOver(event, layout.key)}
                      onDragLeave={() => handleReorderDragLeave(layout.key)}
                      onDrop={(event) => event.preventDefault()}
                      onDragEnd={handleReorderDragEnd}
                      style={reorderModalItemStyle(isDragging, isReorderGoldPosition(index), isLocked)}
                    >
                      <div style={reorderModalLayoutNumberStyle}>{layout.title}</div>
                      <div style={reorderModalLayoutFrameStyle}>{renderLayout(layout, false, true)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
        {touchDragState && (
          <div
            style={touchDragPreviewStyle(
              touchDragState.x,
              touchDragState.y,
              touchDragState.width,
              touchDragState.height
            )}
          >
            <img
              src={buildImageUrl(touchDragState.photo.src)}
              alt={touchDragState.photo.name}
              style={touchDragPreviewImageStyle}
            />
          </div>
        )}
        {loadingPhotos && <div style={pageCoverStyle} />}
        <style jsx global>{`
          [data-layout-scroll="true"] {
            scrollbar-width: none;
            -ms-overflow-style: none;
          }
          [data-layout-scroll="true"]::-webkit-scrollbar {
            display: none;
          }
          [data-mobile-page-carousel="true"]::-webkit-scrollbar {
            display: none;
          }
          body.layouts-dragging,
          body.layouts-dragging *,
          body.layouts-dragging *::before,
          body.layouts-dragging *::after {
            cursor: grabbing !important;
          }
        `}</style>
      </main>
    );
  }

  return (
    <main style={pageStyle} onClick={handlePageBackgroundClick}>
      <div ref={stickySectionRef} style={stickySectionStyle}>
        <div style={topStickyRowStyle}>
          <div style={sideControlsColumnStyle}>
            <div style={sideControlTopCardStyle}>
              <div style={sideTopBlockStyle}>
                <div style={sideTitleStyle}>{childDisplayName || "Личные развороты"}</div>
              </div>
              <div style={sideMiddleBlockStyle}>
                <button
                  onClick={toggleGroupSelectionDone}
                  disabled={!groupSelectionDone && !canEnableGroupDone}
                  style={{
                    ...favoriteToggleWrapStyle,
                    opacity: !groupSelectionDone && !canEnableGroupDone ? 0.45 : 1,
                    cursor: !groupSelectionDone && !canEnableGroupDone ? "not-allowed" : "pointer",
                  }}
                  title={
                    !groupSelectionDone && !canEnableGroupDone
                      ? groupDoneEnableReason || "Сначала заполни обязательные фото"
                      : "Отметить, что выбор сделан"
                  }
                >
                  <span style={sideToggleLabelStyle}>Выбор сделан</span>
                  <span style={groupDoneToggleTrackStyle(groupSelectionDone)}>
                    <span style={groupDoneToggleThumbStyle(groupSelectionDone)} />
                  </span>
                </button>
              </div>
            </div>
            <div style={sideControlBottomCardStyle}>
              <div style={sideCompactToggleListStyle}>
                <button
                  onClick={() => setShowUsedOnly((prev) => !prev)}
                  style={favoriteToggleWrapStyle}
                  title="Показать фото, которые уже вставлены в макеты"
                >
                  <span style={sideToggleLabelStyle}>В макетах</span>
                  <span style={compactToggleTrackStyle(showUsedOnly)}>
                    <span style={compactToggleThumbStyle(showUsedOnly)} />
                  </span>
                </button>
                <div style={sideDualToggleRowStyle}>
                  <button
                    onClick={() => setShowHorizontalOnly((prev) => !prev)}
                    style={sideMiniToggleWrapStyle}
                    title="Показать горизонтальные фото"
                  >
                    <span style={sideMiniToggleLabelStyle}>Гор</span>
                    <span style={compactToggleTrackStyle(showHorizontalOnly)}>
                      <span style={compactToggleThumbStyle(showHorizontalOnly)} />
                    </span>
                  </button>
                  <button
                    onClick={() => setShowVerticalOnly((prev) => !prev)}
                    style={sideMiniToggleWrapStyle}
                    title="Показать вертикальные фото"
                  >
                    <span style={sideMiniToggleLabelStyle}>Вер</span>
                    <span style={compactToggleTrackStyle(showVerticalOnly)}>
                      <span style={compactToggleThumbStyle(showVerticalOnly)} />
                    </span>
                  </button>
                </div>
                <button
                  onClick={() => setShowFavoritesOnly((prev) => !prev)}
                  style={favoriteToggleWrapStyle}
                  title="Показать только избранное"
                >
                  <span style={sideToggleLabelStyle}>Избранное</span>
                  <span style={compactToggleTrackStyle(showFavoritesOnly)}>
                    <span style={compactToggleThumbStyle(showFavoritesOnly)} />
                  </span>
                </button>
              </div>
            </div>
            <div style={sideControlPrintCardStyle}>
              <button
                onClick={() => setShowPrintOnly((prev) => !prev)}
                style={favoriteToggleWrapStyle}
                title="Показать только фото, отмеченные на печать 20х30"
              >
                <span style={sideToggleLabelStyle}>Фото на печать</span>
                <span style={compactToggleTrackStyle(showPrintOnly)}>
                  <span style={compactToggleThumbStyle(showPrintOnly)} />
                </span>
              </button>
            </div>
          </div>
          {canScrollLeft && (
            <button
              onClick={() => scrollLayouts("left")}
              style={layoutArrowStyle}
              title="Прокрутить влево"
            >
              ❮
            </button>
          )}
          <div
            ref={layoutsScrollRef}
            style={layoutsScrollViewportStyle(layoutsOverflow, isLayoutsDragging)}
            data-layout-scroll="true"
            onMouseDown={handleLayoutsMouseDown}
          >
            <div style={layoutsRowStyle}>
              {orderedLayouts.map((layout, index) => {
                const isHovered = hoveredLayoutKey === layout.key;
                const hideHoverTools = layoutPlusHoverKey === layout.key;
                return (
                  <Fragment key={layout.key}>
                    <div
                      ref={(node) => {
                        layoutCardRefs.current[layout.key] = node;
                      }}
                      data-stop-clear="true"
                      style={smallLayoutCardStyle(
                        isHovered,
                        hideHoverTools,
                        false,
                        false,
                        isGoldPosition(index),
                        layout.key === VIGNETTE_LAYOUT_KEY
                      )}
                      onClick={() => handleLayoutCardClick(layout.key)}
                      onMouseEnter={() => setHoveredLayoutKey(layout.key)}
                      onMouseLeave={() => {
                        setHoveredLayoutKey(null);
                        setLayoutPlusHoverKey(null);
                      }}
                    >
                      {isHovered && !hideHoverTools && canReplaceLayout(layout) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (layout.key === COVER_LAYOUT_KEY) {
                              replaceLayoutVariant(
                                layout,
                                layout.variant === "cover-back-2h" ? "cover-back-v" : "cover-back-2h"
                              );
                              return;
                            }
                            if (isFractionalFirstLayout(layout)) {
                              openReplaceLayoutPicker(layout.key);
                              return;
                            }
                            replaceLayoutVariant(
                              layout,
                              getNextPersonalSpreadVariant(layout.variant)
                            );
                          }}
                          style={layoutReplaceButtonStyle}
                          title={layout.key === COVER_LAYOUT_KEY ? "Сменить заднюю обложку" : "Сменить комбинацию"}
                        >
                          ↻
                        </button>
                      )}
                      {isHovered && !hideHoverTools && canDeleteLayout(layout) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteGroupSpread(layout);
                          }}
                          style={layoutDeleteButtonStyle}
                          title="Удалить разворот"
                        >
                          <TrashGlyph />
                        </button>
                      )}
                      <div style={smallLayoutTitleStyle}>{layout.title}</div>
                      {renderLayout(layout, false)}
                    </div>
                    {layout.key === VIGNETTE_LAYOUT_KEY && renderPrintFolderCard()}
                  </Fragment>
                );
              })}
              <button
                onClick={(event) => {
                  if (suppressLayoutClickRef.current) {
                    event.preventDefault();
                    event.stopPropagation();
                    return;
                  }
                  setLayoutVariantTargetKey(null);
                  handleAddGroupSpread();
                }}
                disabled={addingSpread}
                style={addSpreadCardStyle}
                title="Добавить разворот"
              >
                <span style={{ fontSize: "34px", lineHeight: 1 }}>+</span>
                <span
                  style={{
                    fontSize: "15px",
                    lineHeight: 1.25,
                    textAlign: "center",
                  }}
                >
                  {addingSpread ? "Добавляю..." : "Добавить разворот"}
                </span>
              </button>
              {orderedLayouts.length > 0 && (
                <div style={reorderCardStyle(false)}>
                  <button
                    onClick={openReorderModal}
                    style={reorderButtonStyle(false)}
                    title="Изменить порядок разворотов"
                  >
                    Изменить порядок разворотов
                  </button>

                  <button
                    onClick={() => applyAutoArrangeFavorites(true)}
                    disabled={
                      runningAutoArrange ||
                      clearingLayouts ||
                      favoriteIds.length === 0 ||
                      hasAnyPlacedPhotos
                    }
                    style={secondaryActionButtonStyle(
                      runningAutoArrange ||
                        clearingLayouts ||
                        favoriteIds.length === 0 ||
                        hasAnyPlacedPhotos
                    )}
                    title={
                      hasAnyPlacedPhotos
                        ? "Расстановка доступна только когда развороты и задняя обложка пустые"
                        : "Авторасстановка избранного"
                    }
                  >
                    Авторасстановка избранного
                  </button>

                  <button
                    onClick={handleClearSelection}
                    disabled={runningAutoArrange || clearingLayouts}
                    style={dangerActionButtonStyle(runningAutoArrange || clearingLayouts)}
                    title="Очистить выбор"
                  >
                    Очистить выбор
                  </button>
                </div>
              )}
            </div>
          </div>
          {canScrollRight && (
            <button
              onClick={() => scrollLayouts("right")}
              style={layoutArrowStyle}
              title="Прокрутить вправо"
            >
              ❯
            </button>
          )}
        </div>
      </div>
      <div style={sectionStyle}>
        {photosError && (
          <div style={{ color: "#ffb3b3", marginBottom: "16px" }}>{photosError}</div>
        )}
        {loadingPhotos ? (
          <div style={emptyBlockStyle}>Загружаю фото...</div>
        ) : filteredPhotos.length === 0 ? (
          <div style={emptyBlockStyle}>
            {showPrintOnly
              ? "В печати пока пусто"
              : showFavoritesOnly
              ? "В избранном пока пусто"
              : "Фото не найдены"}
          </div>
        ) : (
          <>
            <div ref={galleryWrapRef} style={photoGalleryWrapStyle}>
              {justifiedRows.map((row, rowIndex) => (
                <div key={`row-${rowIndex}`} style={photoRowStyle}>
                  {row.map(({ photo, globalIndex, width, height }) => {
                    const isUsed = usedPhotoIds.has(photo.photoKey);
                    const isHovered = hoveredPhotoKey === photo.photoKey;
                    const canAssignToActiveSlot = activeSlot
                      ? canPlacePhotoInSlot(
                          photo,
                          activeSlot.layoutKey,
                          activeSlot.slotKey
                        ).allowed
                      : true;
                    return (
                      <div
                        key={photo.photoKey}
                        data-stop-clear="true"
                        draggable
                        onDragStart={(event) => handlePhotoDragStart(event, photo)}
                        onDragEnd={handlePhotoDragEnd}
                        onTouchStart={(event) => handlePhotoTouchStart(event, photo)}
                        onTouchMove={(event) => handlePhotoTouchMove(event, photo)}
                        onTouchEnd={handlePhotoTouchEnd}
                        onTouchCancel={handlePhotoTouchCancel}
                        style={photoCardStyle(
                          isUsed,
                          isHovered,
                          width,
                          height,
                          draggedPhotoKey === photo.photoKey
                        )}
                        onMouseEnter={() => setHoveredPhotoKey(photo.photoKey)}
                        onMouseLeave={() => setHoveredPhotoKey(null)}
                      >
                        <div style={photoInnerStyle}>
                          {activeSlot && (
                            <button
                              onClick={() => assignPhotoToSlot(photo)}
                              disabled={!canAssignToActiveSlot}
                              style={photoAssignButtonStyle(
                                isHovered,
                                !canAssignToActiveSlot
                              )}
                              title={
                                canAssignToActiveSlot
                                  ? "Добавить в макет"
                                  : "Это фото сюда нельзя вставить"
                              }
                            >
                              +
                            </button>
                          )}
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              addPhotoToPrintFolder(photo);
                            }}
                            onContextMenu={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              removePhotoFromPrintFolder(photo.photoKey);
                            }}
                            style={printPhotoButtonStyle(
                              printPhotoIds.has(photo.photoKey),
                              getPhotoOrientation(photo) === "vertical"
                            )}
                            title={
                              printPhotoIds.has(photo.photoKey)
                                ? `Печать 20х30: ${formatPrintUnits(getPrintPhotoCount(photo.photoKey))}. ЛКМ добавляет, ПКМ убирает`
                                : "ЛКМ - добавить в печать 20х30, ПКМ - убрать"
                            }
                          >
                            <PrinterGlyph active={printPhotoIds.has(photo.photoKey)} />
                          </button>
                          <button
                            onClick={() => toggleFavorite(photo)}
                            style={heartButtonStyle(isFavorite(photo))}
                            title={
                              isFavorite(photo)
                                ? "Убрать из избранного"
                                : "Добавить в избранное"
                            }
                          >
                            {isFavorite(photo) ? "♥" : "♡"}
                          </button>
                              <img
                            src={buildImageUrl(photo.src)}
                            alt={photo.name}
                            loading="lazy"
                            onLoad={(event) => handlePhotoLoad(photo.photoKey, event)}
                            onClick={() => {
                              if (suppressPhotoOpenRef.current) return;
                              setViewerIndex(globalIndex);
                            }}
                            style={photoImageStyle(width, height)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            {totalPages > 1 && (
              <div style={paginationWrapStyle}>
                <button
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  style={paginationArrowStyle(currentPage === 1)}
                >
                  ←
                </button>
                {getVisiblePageItems(totalPages, currentPage).map((item, index) => {
                  if (typeof item === "string") {
                    return (
                      <div key={`${item}-${index}`} style={paginationDotsStyle}>
                        …
                      </div>
                    );
                  }
                  return (
                    <button
                      key={item}
                      onClick={() => setCurrentPage(item)}
                      style={paginationNumberStyle(item === currentPage)}
                    >
                      {item}
                    </button>
                  );
                })}
                <button
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  style={paginationArrowStyle(currentPage === totalPages)}
                >
                  →
                </button>
              </div>
            )}
          </>
        )}
      </div>
      {viewerPhoto && !layoutViewer && (
        <div onClick={() => setViewerIndex(null)} style={viewerOverlayStyle}>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setViewerIndex((prev) => {
                if (prev === null) return prev;
                return prev <= 0 ? filteredPhotos.length - 1 : prev - 1;
              });
            }}
            style={viewerArrowLeftStyle}
          >
            ←
          </button>
          <div style={viewerContentStyle}>
            <div onClick={(e) => e.stopPropagation()} style={viewerImageWrapStyle}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleFavorite(viewerPhoto);
                }}
                style={viewerImageHeartStyle(isFavorite(viewerPhoto))}
                title={isFavorite(viewerPhoto) ? "Убрать из избранного" : "Добавить в избранное"}
              >
                {isFavorite(viewerPhoto) ? "♥" : "♡"}
              </button>
              <button
                onClick={(event) => {
                  event.stopPropagation();
                  addPhotoToPrintFolder(viewerPhoto);
                }}
                onContextMenu={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  removePhotoFromPrintFolder(viewerPhoto.photoKey);
                }}
                style={viewerImagePrintStyle(printPhotoIds.has(viewerPhoto.photoKey))}
                title={
                  printPhotoIds.has(viewerPhoto.photoKey)
                    ? `Печать 20х30: ${formatPrintUnits(getPrintPhotoCount(viewerPhoto.photoKey))}. ЛКМ добавляет, ПКМ убирает`
                    : "ЛКМ - добавить в печать 20х30, ПКМ - убрать"
                }
              >
                <PrinterGlyph active={printPhotoIds.has(viewerPhoto.photoKey)} />
              </button>
              <img
                src={buildImageUrl(viewerPhoto.fullSrc || viewerPhoto.src)}
                alt={viewerPhoto.name}
                style={viewerImageStyle}
              />
            </div>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setViewerIndex((prev) => {
                if (prev === null) return prev;
                return prev >= filteredPhotos.length - 1 ? 0 : prev + 1;
              });
            }}
            style={viewerArrowRightStyle}
          >
            →
          </button>
        </div>
      )}
      {touchDragState && (
        <div
          style={touchDragPreviewStyle(
            touchDragState.x,
            touchDragState.y,
            touchDragState.width,
            touchDragState.height
          )}
        >
          <img
            src={buildImageUrl(touchDragState.photo.src)}
            alt={touchDragState.photo.name}
            style={touchDragPreviewImageStyle}
          />
        </div>
      )}
      {layoutViewer && (
        <div onClick={() => setLayoutViewerKey(null)} style={viewerOverlayStyle}>
          {prevLayoutViewerKey && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLayoutViewerKey(prevLayoutViewerKey);
              }}
              style={viewerArrowLeftStyle}
            >
              ←
            </button>
          )}
          <div onClick={(e) => e.stopPropagation()} style={layoutViewerContentStyle}>
            <div style={layoutViewerTitleStyle}>{layoutViewer.title}</div>
            <div style={layoutViewerFrameStyle}>{renderLayout(layoutViewer, true)}</div>
          </div>
          {nextLayoutViewerKey && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLayoutViewerKey(nextLayoutViewerKey);
              }}
              style={viewerArrowRightStyle}
            >
              →
            </button>
          )}
        </div>
      )}
      {isPrintFolderOpen && (
        <div onClick={() => setIsPrintFolderOpen(false)} style={printFolderModalOverlayStyle}>
          <div
            onClick={(e) => e.stopPropagation()}
            style={printFolderModalCardStyle}
          >
            <div style={printFolderModalHeaderStyle}>
              <div>
                <div style={printFolderModalTitleStyle}>Фото на печать 20х30</div>
                <div style={printFolderModalTextStyle}>
                  {printPhotos.length === 0
                    ? "Папка пока пустая. Добавь фото через значок принтера или перетаскиванием."
                    : `Добавлено ${formatPrintUnits(printTotalCount)}.`}
                </div>
              </div>
            </div>
            {printPhotos.length === 0 ? (
              <div style={printFolderModalEmptyStyle}>Здесь будут фото для печати 20х30</div>
            ) : (
              <div style={printFolderModalGridStyle}>
                {printPhotos.map((item) => {
                  const photo = item.photo;
                  const isHovered = hoveredPrintPhotoKey === item.photoKey;
                  const orientation = getPhotoOrientation(photo);
                  return (
                    <div
                      key={item.photoKey}
                      style={printModalThumbWrapStyle(orientation)}
                      onMouseEnter={() => setHoveredPrintPhotoKey(item.photoKey)}
                      onMouseLeave={() =>
                        setHoveredPrintPhotoKey((prev) =>
                          prev === item.photoKey ? null : prev
                        )
                      }
                    >
                      <img
                        src={buildImageUrl(photo.src)}
                        alt={photo.name}
                        style={printModalThumbImageStyle(orientation)}
                      />
                      <div style={printModalThumbCountBadgeStyle}>{formatPrintUnits(item.count)}</div>
                      {isHovered && (
                        <>
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              removePhotoFromPrintFolder(item.photoKey);
                            }}
                            style={printModalThumbDeleteButtonStyle}
                            title="Убрать один экземпляр из печати 20х30"
                          >
                            <TrashGlyph />
                          </button>
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              addPhotoToPrintFolder(photo);
                            }}
                            style={printModalThumbAddButtonStyle}
                            title="Добавить ещё один экземпляр в печать 20х30"
                          >
                            +
                          </button>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div style={printFolderModalFooterStyle}>
              <button
                onClick={() => setIsPrintFolderOpen(false)}
                style={printFolderModalCloseButtonStyle}
              >
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
      {isSpreadPickerOpen && (
        <div onClick={() => {
          setIsSpreadPickerOpen(false);
          setLayoutVariantTargetKey(null);
        }} style={pickerOverlayStyle}>
          <div onClick={(e) => e.stopPropagation()} style={pickerCardStyle}>
            <div style={pickerTitleStyle}>{layoutVariantTargetKey ? "Выбери новую комбинацию - старые фото будут удалены" : "Выбери комбинацию для нового разворота"}</div>
            <div style={pickerGridStyle}>
              {pickerVariants.map((variant) => (
                <button
                  key={variant.id}
                  onClick={() => {
                    const targetLayout = layoutVariantTargetKey
                      ? orderedLayouts.find((item) => item.key === layoutVariantTargetKey) || null
                      : null;
                    if (targetLayout) {
                      replaceLayoutVariant(targetLayout, variant.id);
                      return;
                    }
                    createExtraSpread(variant.id);
                  }}
                  onMouseEnter={() => setHoveredVariantId(variant.id)}
                  onMouseLeave={() => setHoveredVariantId((prev) => (prev === variant.id ? null : prev))}
                  disabled={addingSpread}
                  style={pickerOptionStyle(hoveredVariantId === variant.id)}
                >
                  {renderVariantPreview(variant.id)}
                </button>
              ))}
            </div>
            <button
              onClick={() => setIsSpreadPickerOpen(false)}
              style={pickerCloseButtonStyle}
            >
              Отмена
            </button>
          </div>
        </div>
      )}
      {isReorderModalOpen && (
        <div
          onClick={closeReorderModal}
          style={reorderModalOverlayStyle}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={reorderModalCardStyle}
          >
            <div style={reorderModalHeaderStyle}>
              <div>
                <div style={reorderModalTitleStyle}>Изменить порядок разворотов</div>
                <div style={reorderModalTextStyle}>
                  Зажми разворот и перетащи. Перестановка видна сразу.
                </div>
              </div>
              <button
                onClick={handleReorderDone}
                style={reorderModalDoneButtonStyle}
              >
                Готово
              </button>
            </div>
            <div style={reorderModalGridStyle}>
              {reorderModalLayouts.map((layout, index) => {
                const isDragging = draggedLayoutKey === layout.key;
                const isLocked = isFractionalFirstLayout(layout);
                return (
                  <div
                    key={layout.key}
                    draggable={!isLocked}
                    onDragStart={(event) => handleReorderDragStart(event, layout.key)}
                    onDragOver={(event) => handleReorderDragOver(event, layout.key)}
                    onDragLeave={() => handleReorderDragLeave(layout.key)}
                    onDrop={(event) => event.preventDefault()}
                    onDragEnd={handleReorderDragEnd}
                    style={reorderModalItemStyle(isDragging, isReorderGoldPosition(index), isLocked)}
                  >
                    <div style={reorderModalLayoutNumberStyle}>{layout.title}</div>
                    <div style={reorderModalLayoutFrameStyle}>{renderLayout(layout, false, true)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
      {loadingPhotos && <div style={pageCoverStyle} />}
      <style jsx global>{`
        [data-layout-scroll="true"] {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }
        [data-layout-scroll="true"]::-webkit-scrollbar {
          display: none;
        }
        body.layouts-dragging,
        body.layouts-dragging *,
        body.layouts-dragging *::before,
        body.layouts-dragging *::after {
          cursor: grabbing !important;
        }
      `}</style>
    </main>
  );
}
const mobilePageStyle: React.CSSProperties = {
  minHeight: "100dvh",
  height: "100dvh",
  background: "#000",
  color: "#fff",
  padding: "8px 0 0",
  fontFamily: "Arial, sans-serif",
  touchAction: "pan-y",
  overflow: "hidden",
  width: "100%",
  maxWidth: "100vw",
  boxSizing: "border-box",
  display: "flex",
  flexDirection: "column",
};
const mobileStickyWrapStyle: React.CSSProperties = {
  position: "relative",
  zIndex: 70,
  flex: "0 0 auto",
  marginBottom: "0",
  paddingTop: "2px",
  paddingBottom: "8px",
  background: "rgba(0,0,0,0.96)",
  width: "100%",
  boxSizing: "border-box",
};
const mobileChildTitleStyle: React.CSSProperties = {
  fontSize: "28px",
  fontWeight: 800,
  lineHeight: 1.1,
  padding: "0 12px 8px",
  textAlign: "center",
};
const mobileTopSectionStyle: React.CSSProperties = {
  width: "100%",
  borderRadius: "0",
  background: "rgba(20,24,30,0.98)",
  padding: "0 0 6px",
  boxShadow: "0 10px 24px rgba(0,0,0,0.22)",
  boxSizing: "border-box",
  overflow: "hidden",
};
const mobileTopSectionBodyStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateRows: "auto",
  gap: "0",
  width: "100%",
};
const mobileLayoutsViewportStyle: React.CSSProperties = {
  display: "flex",
  overflowX: "auto",
  scrollSnapType: "x mandatory",
  touchAction: "pan-x",
  overscrollBehaviorX: "contain",
  width: "100%",
  maxWidth: "100vw",
  boxSizing: "border-box",
};
const mobileLayoutSlideStyle: React.CSSProperties = {
  minWidth: "100%",
  width: "100%",
  scrollSnapAlign: "start",
  boxSizing: "border-box",
};
const mobileLayoutCardOuterStyle: React.CSSProperties = {
  position: "relative",
  width: "100%",
  boxSizing: "border-box",
};
const mobileLayoutCardButtonStyle = (isGold: boolean, _isNarrow: boolean): React.CSSProperties => ({
  width: "100%",
  border: isGold ? "1px solid rgba(214,170,78,0.5)" : "1px solid rgba(255,255,255,0.08)",
  background: "#101419",
  borderRadius: "18px",
  padding: "6px",
  textAlign: "left",
  cursor: "zoom-in",
  boxShadow: "0 6px 18px rgba(0,0,0,0.24)",
  color: "#fff",
  display: "block",
  boxSizing: "border-box",
});
const mobileLayoutTitleStyle: React.CSSProperties = {
  marginBottom: "10px",
  fontSize: "12px",
  lineHeight: 1.2,
  fontWeight: 400,
  color: "rgba(255,255,255,0.72)",
  textAlign: "center",
};
const mobileLayoutChangeButtonStyle: React.CSSProperties = {
  position: "absolute",
  top: "16px",
  left: "14px",
  zIndex: 6,
  width: "36px",
  height: "36px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(10,10,10,0.72)",
  color: "#fff",
  fontSize: "16px",
  cursor: "pointer",
  padding: 0,
};
const mobileDeleteSpreadButtonStyle: React.CSSProperties = {
  position: "absolute",
  top: "16px",
  right: "14px",
  zIndex: 6,
  width: "36px",
  height: "36px",
  borderRadius: "999px",
  border: "1px solid rgba(255,120,120,0.35)",
  background: "rgba(10,10,10,0.72)",
  color: "#fff",
  fontSize: "18px",
  cursor: "pointer",
  padding: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
const mobilePrintFolderCardStyle: React.CSSProperties = {
  width: "100%",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "#101419",
  borderRadius: "18px",
  padding: "6px",
  textAlign: "left",
  color: "#fff",
  cursor: "pointer",
  boxShadow: "0 6px 18px rgba(0,0,0,0.24)",
  boxSizing: "border-box",
};
const mobilePrintFolderFrameStyle: React.CSSProperties = {
  minHeight: "242px",
  borderRadius: "18px",
  background: "rgba(255,255,255,0.035)",
  border: "1px solid rgba(255,255,255,0.08)",
  position: "relative",
  overflow: "hidden",
  padding: "12px",
};
const mobilePrintFolderPreviewGridStyle = (count: number): React.CSSProperties => ({
  display: "grid",
  gridTemplateColumns: count <= 1 ? "1fr" : "repeat(2, minmax(0, 1fr))",
  gap: "8px",
  minHeight: "174px",
});
const mobilePrintFolderPreviewThumbStyle: React.CSSProperties = {
  position: "relative",
  aspectRatio: "4 / 3",
  borderRadius: "12px",
  overflow: "hidden",
  background: "#0b0f14",
};
const mobilePrintFolderPreviewImageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
};
const mobilePrintFolderPreviewBadgeStyle: React.CSSProperties = {
  position: "absolute",
  right: "8px",
  bottom: "8px",
  minWidth: "56px",
  height: "26px",
  borderRadius: "999px",
  padding: "0 10px",
  background: "rgba(0,0,0,0.72)",
  border: "1px solid rgba(255,255,255,0.18)",
  color: "#fff",
  fontSize: "12px",
  fontWeight: 800,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
const mobilePrintFolderEmptyStyle: React.CSSProperties = {
  minHeight: "174px",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "10px",
};
const mobilePrintFolderHintTextStyle: React.CSSProperties = {
  fontSize: "13px",
  lineHeight: 1.35,
  textAlign: "center",
  color: "rgba(255,255,255,0.6)",
};
const mobilePrintFolderCountTextStyle: React.CSSProperties = {
  marginTop: "10px",
  fontSize: "14px",
  lineHeight: 1.2,
  fontWeight: 800,
  color: "#ddb75a",
  textAlign: "center",
};
const mobileAddSlideCardStyle: React.CSSProperties = {
  minHeight: "272px",
  borderRadius: "22px",
  border: "1px dashed rgba(255,255,255,0.18)",
  background: "#101419",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "12px",
};
const mobileAddSpreadButtonStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  borderRadius: "20px",
  border: "none",
  background: "transparent",
  color: "#fff",
  cursor: "pointer",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "8px",
  fontSize: "15px",
  fontWeight: 700,
};
const mobileDotsWrapStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "4px",
  minHeight: "4px",
};
const mobileDotStyle = (active: boolean): React.CSSProperties => ({
  width: active ? "14px" : "4px",
  height: "2px",
  borderRadius: "999px",
  border: "none",
  background: active ? "#ffffff" : "rgba(255,255,255,0.24)",
  transition: "0.2s",
  padding: 0,
  cursor: "pointer",
});
const mobileToggleRowWrapStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) auto",
  alignItems: "center",
  gap: "6px",
  marginTop: "6px",
  padding: "0 8px",
  width: "100%",
  boxSizing: "border-box",
};
const mobileToggleCardStyle: React.CSSProperties = {
  minHeight: "34px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "rgba(20,24,30,0.98)",
  color: "#fff",
  padding: "0 10px",
  borderRadius: "12px",
  cursor: "pointer",
  boxSizing: "border-box",
};
const mobileToggleTextStyle: React.CSSProperties = {
  fontSize: "11px",
  color: "rgba(255,255,255,0.95)",
  whiteSpace: "nowrap",
};
const mobileFilterRowStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "8px",
  marginTop: "8px",
  padding: "10px 12px",
  background: "rgba(20,24,30,0.98)",
  borderRadius: "18px",
};
const mobileActionRowStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
  gap: "8px",
  marginTop: "8px",
};
const mobileActionButtonStyle = (disabled = false): React.CSSProperties => ({
  minHeight: "42px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.16)",
  background: disabled ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0.08)",
  color: disabled ? "rgba(255,255,255,0.35)" : "#fff",
  fontSize: "12px",
  fontWeight: 700,
  padding: "0 10px",
  cursor: disabled ? "not-allowed" : "pointer",
});
const mobileDangerButtonStyle = (disabled = false): React.CSSProperties => ({
  ...mobileActionButtonStyle(disabled),
  border: "1px solid rgba(255,120,120,0.18)",
});
const mobilePickerCardStyle: React.CSSProperties = {
  width: "min(390px, 92vw)",
  maxHeight: "66vh",
  overflowY: "auto",
  borderRadius: "24px",
  background: "#0f1318",
  border: "1px solid rgba(255,255,255,0.12)",
  padding: "12px",
};
const mobilePickerTitleStyle: React.CSSProperties = {
  fontSize: "16px",
  fontWeight: 700,
  marginBottom: "10px",
  lineHeight: 1.2,
  textAlign: "center",
};
const mobilePickerGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "10px",
};
const mobilePickerOptionStyle: React.CSSProperties = {
  borderRadius: "16px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "#151b22",
  color: "#fff",
  padding: "10px",
  cursor: "pointer",
};
const mobileCollapseRowStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "flex-end",
  padding: "0 10px",
  width: "100%",
  height: 0,
  marginTop: "0",
  position: "relative",
  zIndex: 4,
  boxSizing: "border-box",
};
const mobileCollapseButtonStyle = (collapsed: boolean): React.CSSProperties => ({
  width: "36px",
  height: "30px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(20,24,30,0.98)",
  cursor: "pointer",
  padding: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  boxShadow: collapsed ? "0 4px 12px rgba(0,0,0,0.2)" : "0 6px 16px rgba(0,0,0,0.24)",
  flex: "0 0 36px",
  alignSelf: "stretch",
});
const mobileCollapseIconStyle = (collapsed: boolean): React.CSSProperties => ({
  width: "16px",
  height: "16px",
  borderLeft: "3px solid rgba(255,255,255,0.96)",
  borderBottom: "3px solid rgba(255,255,255,0.96)",
  transform: collapsed ? "rotate(135deg)" : "rotate(-45deg)",
  transition: "transform 0.18s ease",
  display: "block",
});
const mobileStatusReserveStyle: React.CSSProperties = {
  display: "none",
};
const mobileStatusTextStyle: React.CSSProperties = {
  fontSize: "13px",
  color: "rgba(255,255,255,0.58)",
  lineHeight: 1,
};
const mobilePhotosSectionStyle: React.CSSProperties = {
  flex: "1 1 auto",
  minHeight: 0,
  background: "transparent",
  padding: "8px 0 12px",
  marginBottom: 0,
  overflowX: "hidden",
  overflowY: "auto",
  WebkitOverflowScrolling: "touch",
  overscrollBehaviorY: "contain",
  width: "100%",
  maxWidth: "100vw",
  boxSizing: "border-box",
};
const mobileErrorStyle: React.CSSProperties = {
  color: "#ffb3b3",
  marginBottom: "12px",
};
const mobilePhotosGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
  gap: "6px",
  width: "100%",
  minWidth: 0,
  maxWidth: "100vw",
  boxSizing: "border-box",
};
const mobilePhotoCardStyle = (
  isUsed: boolean,
  isDragging: boolean,
  orientation: PhotoOrientation
): React.CSSProperties => ({
  position: "relative",
  overflow: "hidden",
  borderRadius: "12px",
  border: isUsed ? "2px solid #2fd06d" : "none",
  background: "#12161b",
  width: "100%",
  minWidth: 0,
  opacity: isDragging ? 0.72 : 1,
  gridColumn: orientation === "horizontal" ? "span 2" : "span 1",
  aspectRatio: orientation === "vertical" ? "3 / 4" : "4 / 3",
  boxSizing: "border-box",
});
const mobilePhotoImageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
  background: "#111",
  cursor: "pointer",
  userSelect: "none",
};
const mobilePhotoAssignButtonStyle = (disabled: boolean): React.CSSProperties => ({
  position: "absolute",
  top: "50%",
  left: "50%",
  width: "34px",
  height: "34px",
  borderRadius: "999px",
  border: "none",
  background: disabled ? "rgba(255,255,255,0.18)" : "rgba(255,255,255,0.92)",
  color: disabled ? "rgba(255,255,255,0.55)" : "#000",
  fontSize: "24px",
  lineHeight: 1,
  cursor: disabled ? "not-allowed" : "pointer",
  zIndex: 2,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  transform: "translate(-50%, -50%)",
  boxShadow: disabled ? "none" : "0 8px 20px rgba(0,0,0,0.28)",
});
const mobileHeartButtonStyle = (active: boolean): React.CSSProperties => ({
  position: "absolute",
  top: "8px",
  left: "8px",
  border: "none",
  background: "transparent",
  color: active ? "#ff5a7a" : "rgba(255,255,255,0.96)",
  fontSize: "26px",
  lineHeight: 1,
  cursor: "pointer",
  zIndex: 3,
  padding: 0,
  textShadow: "0 2px 10px rgba(0,0,0,0.8)",
});
const mobilePagerDockStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "40px 1fr 40px",
  gap: "6px",
  alignItems: "center",
  margin: "10px 0 4px",
};
const mobilePagerArrowStyle = (disabled: boolean): React.CSSProperties => ({
  width: "40px",
  height: "40px",
  borderRadius: "999px",
  border: "none",
  background: "transparent",
  color: disabled ? "rgba(255,255,255,0.28)" : "#fff",
  cursor: disabled ? "default" : "pointer",
  fontSize: "20px",
  padding: 0,
});
const mobilePageCarouselStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "4px",
  overflowX: "auto",
  scrollbarWidth: "none",
  msOverflowStyle: "none",
  padding: "0 2px",
};
const mobilePagerNumberStyle = (active: boolean): React.CSSProperties => ({
  minWidth: "38px",
  height: "38px",
  borderRadius: "999px",
  border: "none",
  background: active ? "#fff" : "transparent",
  color: active ? "#000" : "#fff",
  cursor: "pointer",
  fontSize: "14px",
  fontWeight: active ? 700 : 500,
  padding: "0 10px",
  flex: "0 0 auto",
});
const mobilePrintFolderModalCardStyle: React.CSSProperties = {
  width: "min(1120px, 96vw)",
  height: "min(760px, 92vh)",
  maxWidth: "96vw",
  borderRadius: "24px",
  border: "1px solid rgba(222,184,92,0.24)",
  background: "#0f1318",
  boxShadow: "0 24px 70px rgba(0,0,0,0.42)",
  padding: "16px",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
};
const mobilePrintFolderModalGridStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: "grid",
  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
  gap: "12px",
  alignContent: "flex-start",
  overflowY: "auto",
  paddingRight: "4px",
};
const mobilePrintModalThumbWrapStyle = (orientation: PhotoOrientation): React.CSSProperties => ({
  position: "relative",
  width: "100%",
  aspectRatio: orientation === "horizontal" ? "4 / 3" : "3 / 4",
  borderRadius: "16px",
  overflow: "hidden",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.08)",
});
const mobilePrintModalThumbImageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
  background: "#0b0f14",
};
const mobileReorderModalCardStyle: React.CSSProperties = {
  width: "min(720px, 96vw)",
  maxHeight: "92vh",
  overflowY: "auto",
  borderRadius: "24px",
  border: "1px solid rgba(255,255,255,0.14)",
  background: "#0f1318",
  padding: "16px",
  boxShadow: "0 20px 60px rgba(0,0,0,0.42)",
};
const mobileReorderModalGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr",
  gap: "14px",
};
const pageStyle: React.CSSProperties = {
  minHeight: "100vh",
  background: "#000",
  color: "#fff",
  padding: "8px 10px 18px",
  fontFamily: "Arial, sans-serif",
};
const sectionStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "28px",
  background: "#0d0f12",
  padding: "12px",
  marginBottom: "12px",
};
const folderSectionStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "28px",
  background: "#0d0f12",
  padding: "18px",
};
const folderHeaderStyle: React.CSSProperties = {
  marginBottom: "18px",
};
const folderTitleRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  flexWrap: "wrap",
};
const folderSubtitleStyle: React.CSSProperties = {
  marginTop: "8px",
  color: "rgba(255,255,255,0.66)",
  fontSize: "16px",
};
const pinBadgeStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  height: "34px",
  borderRadius: "999px",
  padding: "0 14px",
  background: "rgba(255,255,255,0.08)",
  border: "1px solid rgba(255,255,255,0.16)",
  fontSize: "14px",
  color: "rgba(255,255,255,0.88)",
};
const folderGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: "14px",
};
const childFolderCardStyle = (isDone: boolean): React.CSSProperties => ({
  position: "relative",
  borderRadius: "24px",
  border: isDone ? "1px solid rgba(88,205,120,0.35)" : "1px solid rgba(255,255,255,0.12)",
  background: isDone ? "rgba(30,85,46,0.34)" : "#14171b",
  color: "#fff",
  padding: "18px",
  minHeight: "220px",
  cursor: "pointer",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "12px",
  textAlign: "center",
});
const childFolderCopyIconButtonStyle: React.CSSProperties = {
  position: "absolute",
  top: "14px",
  right: "14px",
  width: "44px",
  height: "44px",
  borderRadius: "14px",
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(255,255,255,0.06)",
  color: "rgba(255,255,255,0.9)",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  cursor: "pointer",
};
const childFolderIconWrapStyle: React.CSSProperties = {
  position: "absolute",
  top: "18px",
  left: "18px",
  color: "#f0c94d",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  pointerEvents: "none",
};
const childFolderNameStyle: React.CSSProperties = {
  fontSize: "20px",
  fontWeight: 700,
  lineHeight: 1.2,
};
const childFolderDoneTextStyle = (isDone: boolean): React.CSSProperties => ({
  minHeight: "24px",
  fontSize: "15px",
  fontWeight: 600,
  lineHeight: 1.2,
  color: isDone ? "#58cd78" : "transparent",
});
const backToFoldersButtonStyle: React.CSSProperties = {
  appearance: "none",
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(255,255,255,0.06)",
  color: "#fff",
  borderRadius: "14px",
  padding: "8px 12px",
  fontSize: "14px",
  fontWeight: 700,
  cursor: "pointer",
};
const stickySectionStyle: React.CSSProperties = {
  position: "sticky",
  top: "0",
  zIndex: 50,
  border: "1px solid rgba(255,255,255,0.12)",
  borderRadius: "28px",
  background: "#0d0f12",
  padding: "10px 12px 12px",
  marginBottom: "12px",
  boxShadow: "0 14px 34px rgba(0,0,0,0.35)",
  overflow: "hidden",
  overflowY: "auto",
};
const topStickyRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "stretch",
  gap: "14px",
};
const sideControlsColumnStyle: React.CSSProperties = {
  width: "190px",
  minWidth: "190px",
  display: "grid",
  gridTemplateRows: "76px 114px 46px",
  gap: "10px",
  height: "256px",
};
const sideControlTopCardStyle: React.CSSProperties = {
  borderRadius: "24px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "#12171c",
  padding: "14px 14px 10px",
  display: "grid",
  gridTemplateRows: "auto 1fr",
  gap: "10px",
  minHeight: 0,
};
const sideControlBottomCardStyle: React.CSSProperties = {
  borderRadius: "24px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "#12171c",
  padding: "10px 14px",
  display: "grid",
  alignContent: "stretch",
  minHeight: 0,
};
const sideControlPrintCardStyle: React.CSSProperties = {
  borderRadius: "20px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "#12171c",
  padding: "10px 14px",
  display: "flex",
  alignItems: "center",
  minHeight: 0,
};
const sideTopBlockStyle: React.CSSProperties = {
  display: "grid",
  gap: "6px",
  alignContent: "flex-start",
};
const sideMiddleBlockStyle: React.CSSProperties = {
  display: "grid",
  gap: "8px",
  alignContent: "end",
  justifyItems: "stretch",
  minHeight: 0,
  paddingTop: "10px",
};
const sideCompactToggleListStyle: React.CSSProperties = {
  display: "grid",
  gap: "6px",
  alignContent: "stretch",
};
const sideDualToggleRowStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 1fr",
  gap: "10px",
  alignItems: "center",
};
const sideMiniToggleWrapStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
  border: "none",
  background: "transparent",
  color: "#fff",
  padding: 0,
  cursor: "pointer",
};
const sideMiniToggleLabelStyle: React.CSSProperties = {
  fontSize: "13px",
  color: "rgba(255,255,255,0.92)",
};
const sideTitleStyle: React.CSSProperties = {
  fontSize: "18px",
  lineHeight: 1.02,
  fontWeight: "bold",
  textAlign: "left",
};
const sideToggleLabelStyle: React.CSSProperties = {
  fontSize: "13px",
  color: "rgba(255,255,255,0.92)",
};
const layoutArrowStyle: React.CSSProperties = {
  alignSelf: "center",
  border: "none",
  background: "transparent",
  color: "#ffffff",
  cursor: "pointer",
  fontSize: "34px",
  lineHeight: 1,
  padding: "0 4px",
  minWidth: "24px",
  textShadow: "0 0 14px rgba(255,255,255,0.14)",
};
const layoutsScrollViewportStyle = (
  overflow: boolean,
  dragging: boolean
): React.CSSProperties => ({
  flex: 1,
  minWidth: 0,
  overflowX: overflow ? "auto" : "hidden",
  overflowY: "hidden",
  touchAction: "pan-y",
  cursor: dragging ? "grabbing" : overflow ? "grab" : "default",
  userSelect: "none",
});
const layoutsRowStyle: React.CSSProperties = {
  display: "flex",
  gap: "18px",
  alignItems: "stretch",
  minWidth: "max-content",
  padding: "2px 4px 6px",
};
const smallLayoutCardStyle = (
  hovered: boolean,
  hideHoverTools: boolean,
  dragOver: boolean,
  isDragging: boolean,
  isGold: boolean,
  isNarrow = false
): React.CSSProperties => ({
  width: isNarrow ? "210px" : "338px",
  flex: "0 0 auto",
  position: "relative",
  borderRadius: "24px",
  background: hovered ? "#14191f" : "#101419",
  border: dragOver
    ? "1px solid rgba(141,194,255,0.75)"
    : isGold
    ? "1px solid rgba(214,170,78,0.9)"
    : "1px solid rgba(255,255,255,0.08)",
  padding: "8px",
  cursor: hideHoverTools ? "default" : "zoom-in",
  transition: "0.18s ease",
  transform: isDragging
    ? "scale(0.98)"
    : hovered
    ? "translateY(-2px)"
    : "translateY(0)",
  opacity: isDragging ? 0.72 : 1,
  boxShadow: hovered ? "0 12px 28px rgba(0,0,0,0.3)" : "0 6px 16px rgba(0,0,0,0.16)",
});
const layoutReplaceButtonStyle: React.CSSProperties = {
  position: "absolute",
  top: "16px",
  left: "16px",
  zIndex: 7,
  width: "38px",
  height: "38px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.28)",
  background: "rgba(10,10,10,0.7)",
  color: "#fff",
  cursor: "pointer",
  fontSize: "18px",
  lineHeight: 1,
  padding: 0,
  boxShadow: "0 6px 18px rgba(0,0,0,0.26)",
};
const layoutDeleteButtonStyle: React.CSSProperties = {
  position: "absolute",
  top: "16px",
  right: "16px",
  zIndex: 7,
  width: "38px",
  height: "38px",
  borderRadius: "999px",
  border: "1px solid rgba(255,120,120,0.45)",
  background: "rgba(10,10,10,0.7)",
  color: "#fff",
  cursor: "pointer",
  fontSize: "18px",
  lineHeight: 1,
  padding: 0,
  boxShadow: "0 6px 18px rgba(0,0,0,0.26)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
const smallLayoutTitleStyle: React.CSSProperties = {
  marginBottom: "10px",
  fontSize: "12px",
  lineHeight: 1.2,
  fontWeight: 400,
  color: "rgba(255,255,255,0.72)",
  textAlign: "center",
};
const slotPlainLabelStyle = (large: boolean): React.CSSProperties => ({
  position: "absolute",
  left: large ? "16px" : "12px",
  right: large ? "58px" : "46px",
  bottom: large ? "14px" : "10px",
  textAlign: "left",
  fontSize: large ? "13px" : "11px",
  lineHeight: 1.2,
  fontWeight: 400,
  color: "rgba(255,255,255,0.82)",
  pointerEvents: "none",
});
const addSpreadCardStyle: React.CSSProperties = {
  width: "338px",
  minWidth: "338px",
  borderRadius: "24px",
  border: "1px dashed rgba(255,255,255,0.22)",
  background: "#12171c",
  color: "#fff",
  cursor: "pointer",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "10px",
  padding: "12px",
};
const reorderCardStyle = (_active: boolean): React.CSSProperties => ({
  width: "338px",
  minWidth: "338px",
  borderRadius: "24px",
  border: "1px dashed rgba(255,255,255,0.16)",
  background: "#101419",
  color: "#fff",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "12px",
  padding: "16px",
});
const reorderButtonStyle = (_active: boolean): React.CSSProperties => ({
  width: "100%",
  minHeight: "52px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "transparent",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: 700,
  cursor: "pointer",
  padding: "0 18px",
});
const secondaryActionButtonStyle = (disabled: boolean): React.CSSProperties => ({
  width: "100%",
  minHeight: "52px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "transparent",
  color: disabled ? "rgba(255,255,255,0.35)" : "#ffffff",
  fontSize: "15px",
  fontWeight: 700,
  cursor: disabled ? "not-allowed" : "pointer",
  padding: "0 18px",
});
const dangerActionButtonStyle = (disabled: boolean): React.CSSProperties => ({
  width: "100%",
  minHeight: "52px",
  borderRadius: "999px",
  border: "1px solid rgba(255,120,120,0.35)",
  background: "rgba(255,80,80,0.08)",
  color: disabled ? "rgba(255,179,179,0.35)" : "#ffb3b3",
  fontSize: "15px",
  fontWeight: 700,
  cursor: disabled ? "not-allowed" : "pointer",
  padding: "0 18px",
});
const layoutShellStyle = (large: boolean, isVignette = false): React.CSSProperties => ({
  aspectRatio: isVignette ? "3 / 3.7" : "4913 / 3496",
  borderRadius: large ? "22px" : "18px",
  border: "none",
  background: "transparent",
  padding: large ? "10px" : "8px",
  display: "grid",
  gridTemplateColumns: "repeat(12, 1fr)",
  gridTemplateRows: "repeat(6, 1fr)",
  gap: large ? "12px" : "9px",
});
const layoutSlotStyle = (
  active: boolean,
  large: boolean,
  dragOver: boolean
): React.CSSProperties => ({
  borderRadius: large ? "15px" : "12px",
  border: dragOver
    ? "2px solid #8dc2ff"
    : active
    ? "2px solid #fff"
    : "1px dashed rgba(255,255,255,0.18)",
  background: dragOver ? "#182331" : "#101418",
  position: "relative",
  overflow: "hidden",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
});
const layoutSlotImageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
};
const slotButtonsWrapStyle: React.CSSProperties = {
  position: "absolute",
  right: "6px",
  bottom: "6px",
  display: "flex",
  gap: "6px",
};
const iconButtonStyle: React.CSSProperties = {
  width: "28px",
  height: "28px",
  borderRadius: "999px",
  border: "none",
  background: "rgba(255,255,255,0.9)",
  color: "#000",
  fontSize: "14px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
};
const deleteIconButtonStyle: React.CSSProperties = {
  width: "30px",
  height: "30px",
  borderRadius: "999px",
  border: "1px solid rgba(255,120,120,0.55)",
  background: "rgba(0,0,0,0.45)",
  color: "#ffb3b3",
  fontSize: "14px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
};
const emptyBlockStyle: React.CSSProperties = {
  minHeight: "220px",
  borderRadius: "18px",
  border: "1px dashed rgba(255,255,255,0.18)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "rgba(255,255,255,0.45)",
  fontSize: "18px",
};
const sideStatusStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "rgba(255,255,255,0.55)",
  textAlign: "center",
};
const photoInnerStyle: React.CSSProperties = {
  position: "relative",
  width: "100%",
  height: "100%",
};
const photoGalleryWrapStyle: React.CSSProperties = {
  display: "grid",
  gap: `${GALLERY_GAP}px`,
};
const photoRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "stretch",
  gap: `${GALLERY_GAP}px`,
  width: "100%",
};
const photoCardStyle = (
  isUsed: boolean,
  isHovered: boolean,
  width: number,
  height: number,
  isDragging: boolean
): React.CSSProperties => ({
  borderRadius: "18px",
  overflow: "hidden",
  border: isUsed
    ? "2px solid #2fd06d"
    : isHovered
    ? "1px solid rgba(255,255,255,0.28)"
    : "1px solid rgba(255,255,255,0.08)",
  background: "#12161b",
  width: `${width}px`,
  height: `${height}px`,
  flex: "0 0 auto",
  transition: "0.18s ease",
  transform: isDragging ? "scale(0.98)" : isHovered ? "translateY(-2px)" : "translateY(0)",
  boxShadow: isHovered ? "0 10px 24px rgba(0,0,0,0.28)" : "none",
  cursor: isDragging ? "grabbing" : "pointer",
  opacity: isDragging ? 0.56 : 1,
});
const photoImageStyle = (width: number, height: number): React.CSSProperties => ({
  width: `${width}px`,
  height: `${height}px`,
  objectFit: "cover",
  display: "block",
  background: "#111",
  cursor: "pointer",
});
const plusButtonStyle = (
  active: boolean,
  large: boolean
): React.CSSProperties => ({
  width: large ? "54px" : "46px",
  height: large ? "54px" : "46px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: active ? "#fff" : "transparent",
  color: active ? "#000" : "#fff",
  fontSize: large ? "30px" : "28px",
  cursor: "pointer",
});
const photoAssignButtonStyle = (
  hovered: boolean,
  disabled: boolean
): React.CSSProperties => ({
  position: "absolute",
  top: "50%",
  left: "50%",
  width: "34px",
  height: "34px",
  borderRadius: "999px",
  border: "none",
  background: disabled
    ? "rgba(255,255,255,0.18)"
    : hovered
    ? "#ffffff"
    : "rgba(255,255,255,0.92)",
  color: disabled ? "rgba(255,255,255,0.55)" : "#000",
  fontSize: "24px",
  lineHeight: 1,
  cursor: disabled ? "not-allowed" : "pointer",
  zIndex: 2,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  transform: "translate(-50%, -50%)",
  boxShadow: hovered && !disabled ? "0 6px 18px rgba(0,0,0,0.28)" : "none",
});
const usedBadgeStyle: React.CSSProperties = {
  display: "none",
};
const heartButtonStyle = (active: boolean): React.CSSProperties => ({
  position: "absolute",
  top: "8px",
  left: "10px",
  border: "none",
  background: "transparent",
  color: active ? "#ff5a7a" : "rgba(255,255,255,0.95)",
  fontSize: "28px",
  lineHeight: 1,
  cursor: "pointer",
  zIndex: 3,
  padding: 0,
  textShadow: "0 2px 10px rgba(0,0,0,0.8)",
});
const favoriteToggleWrapStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "10px",
  width: "100%",
  border: "none",
  background: "transparent",
  color: "#fff",
  cursor: "pointer",
  padding: 0,
};
const favoriteToggleTrackStyle = (active: boolean): React.CSSProperties => ({
  width: "50px",
  height: "28px",
  borderRadius: "999px",
  background: active ? "#ffffff" : "rgba(255,255,255,0.18)",
  position: "relative",
  transition: "0.2s",
  display: "inline-block",
  flexShrink: 0,
});
const favoriteToggleThumbStyle = (active: boolean): React.CSSProperties => ({
  position: "absolute",
  top: "3px",
  left: active ? "25px" : "3px",
  width: "22px",
  height: "22px",
  borderRadius: "999px",
  background: active ? "#000" : "#fff",
  transition: "0.2s",
  display: "block",
});
const groupDoneToggleTrackStyle = (active: boolean): React.CSSProperties => ({
  width: "50px",
  height: "28px",
  borderRadius: "999px",
  background: active ? "#3de380" : "rgba(255,255,255,0.18)",
  position: "relative",
  transition: "0.2s",
  display: "inline-block",
  flexShrink: 0,
});
const groupDoneToggleThumbStyle = (active: boolean): React.CSSProperties => ({
  position: "absolute",
  top: "3px",
  left: active ? "25px" : "3px",
  width: "22px",
  height: "22px",
  borderRadius: "999px",
  background: active ? "#083b1d" : "#fff",
  transition: "0.2s",
  display: "block",
});
const compactToggleTrackStyle = (active: boolean): React.CSSProperties => ({
  width: "42px",
  height: "24px",
  borderRadius: "999px",
  background: active ? "#ffffff" : "rgba(255,255,255,0.18)",
  position: "relative",
  transition: "0.2s",
  display: "inline-block",
  flexShrink: 0,
});
const compactToggleThumbStyle = (active: boolean): React.CSSProperties => ({
  position: "absolute",
  top: "3px",
  left: active ? "21px" : "3px",
  width: "18px",
  height: "18px",
  borderRadius: "999px",
  background: active ? "#000" : "#fff",
  transition: "0.2s",
  display: "block",
});
const printFolderCardStyle = (
  hovered: boolean,
  dragOver: boolean
): React.CSSProperties => ({
  ...smallLayoutCardStyle(hovered, true, dragOver, false, false, false),
  width: "296px",
  cursor: "pointer",
});
const printFolderFrameStyle = (dragOver: boolean): React.CSSProperties => ({
  height: "242px",
  borderRadius: "18px",
  background: dragOver ? "rgba(214,170,78,0.09)" : "rgba(255,255,255,0.035)",
  border: dragOver
    ? "1px solid rgba(214,170,78,0.58)"
    : "1px solid rgba(255,255,255,0.08)",
  display: "flex",
  flexDirection: "column",
  justifyContent: "flex-end",
  position: "relative",
  overflow: "hidden",
  padding: "12px",
  gap: "10px",
});
const printFolderEmptyWrapStyle: React.CSSProperties = {
  flex: 1,
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "12px",
};
const printFolderCenterIconStyle = (previewVisible: boolean): React.CSSProperties => ({
  position: "absolute",
  top: previewVisible ? "16px" : "50%",
  left: "50%",
  transform: previewVisible ? "translateX(-50%) scale(1.02)" : "translate(-50%, -58%) scale(1.08)",
  opacity: 0.97,
  zIndex: 2,
  pointerEvents: "none",
  transition: "0.18s ease",
});
const printFolderPreviewLayerStyle: React.CSSProperties = {
  position: "absolute",
  inset: "12px 12px 44px",
  borderRadius: "14px",
  overflow: "hidden",
  background: "rgba(0,0,0,0.18)",
  zIndex: 1,
};
const printFolderPreviewGridStyle = (count: number): React.CSSProperties => ({
  width: "100%",
  height: "100%",
  display: "grid",
  gridTemplateColumns: count <= 1 ? "1fr" : "repeat(2, minmax(0, 1fr))",
  gap: "8px",
  alignContent: "stretch",
  padding: "62px 8px 8px",
});
const printFolderPreviewThumbStyle: React.CSSProperties = {
  position: "relative",
  minHeight: "78px",
  borderRadius: "14px",
  overflow: "hidden",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.08)",
};
const printFolderPreviewImageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
};
const printFolderPreviewCountBadgeStyle: React.CSSProperties = {
  position: "absolute",
  right: "8px",
  bottom: "8px",
  minWidth: "58px",
  height: "30px",
  borderRadius: "999px",
  padding: "0 10px",
  background: "rgba(0,0,0,0.74)",
  border: "1px solid rgba(255,255,255,0.18)",
  color: "#fff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "13px",
  fontWeight: 700,
  boxShadow: "0 8px 18px rgba(0,0,0,0.28)",
};
const printFolderHintStyle: React.CSSProperties = {
  minHeight: "16px",
  fontSize: "12px",
  lineHeight: 1.2,
  color: "rgba(255,255,255,0.54)",
  textAlign: "center",
  marginBottom: "28px",
};
const printFolderCountStyle: React.CSSProperties = {
  fontSize: "14px",
  lineHeight: 1.2,
  fontWeight: 700,
  color: "rgba(222,184,92,0.92)",
  textAlign: "center",
};
const printFolderModalOverlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.82)",
  zIndex: 3600,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
};
const printFolderModalCardStyle: React.CSSProperties = {
  width: "min(1120px, 96vw)",
  height: "min(760px, 90vh)",
  maxWidth: "96vw",
  borderRadius: "28px",
  border: "1px solid rgba(222,184,92,0.24)",
  background: "#0f1318",
  boxShadow: "0 24px 70px rgba(0,0,0,0.42)",
  padding: "22px",
  display: "flex",
  flexDirection: "column",
  overflow: "hidden",
};
const printFolderModalHeaderStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "flex-start",
  justifyContent: "space-between",
  gap: "18px",
  marginBottom: "18px",
  flexWrap: "wrap",
};
const printFolderModalFooterStyle: React.CSSProperties = {
  paddingTop: "16px",
  display: "flex",
  justifyContent: "center",
};
const printFolderModalTitleStyle: React.CSSProperties = {
  fontSize: "28px",
  lineHeight: 1.1,
  fontWeight: 700,
  color: "#fff",
};
const printFolderModalTextStyle: React.CSSProperties = {
  marginTop: "6px",
  fontSize: "14px",
  lineHeight: 1.35,
  color: "rgba(255,255,255,0.6)",
};
const printFolderModalCloseButtonStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.06)",
  color: "#fff",
  borderRadius: "14px",
  padding: "10px 16px",
  fontSize: "14px",
  lineHeight: 1,
  cursor: "pointer",
};
const printFolderModalEmptyStyle: React.CSSProperties = {
  flex: 1,
  minHeight: "220px",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textAlign: "center",
  color: "rgba(255,255,255,0.56)",
  fontSize: "16px",
  lineHeight: 1.4,
  borderRadius: "22px",
  border: "1px dashed rgba(222,184,92,0.22)",
  background: "rgba(214,170,78,0.04)",
};
const printFolderModalGridStyle: React.CSSProperties = {
  flex: 1,
  minHeight: 0,
  display: "flex",
  flexWrap: "wrap",
  gap: "14px",
  alignContent: "flex-start",
  alignItems: "flex-start",
  justifyContent: "flex-start",
  overflowY: "auto",
  paddingRight: "4px",
};
const printModalThumbWrapStyle = (
  orientation: PhotoOrientation
): React.CSSProperties => ({
  position: "relative",
  width: orientation === "horizontal" ? "338px" : "172px",
  height: "240px",
  borderRadius: "18px",
  overflow: "hidden",
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.08)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flex: "0 0 auto",
});
const printModalThumbImageStyle = (
  orientation: PhotoOrientation
): React.CSSProperties => ({
  width: "100%",
  height: "100%",
  objectFit: "cover",
  objectPosition: "center",
  display: "block",
  background: "#0b0f14",
  padding: 0,
});
const printModalThumbCountBadgeStyle: React.CSSProperties = {
  position: "absolute",
  left: "50%",
  bottom: "12px",
  transform: "translateX(-50%)",
  minWidth: "84px",
  height: "36px",
  borderRadius: "999px",
  padding: "0 14px",
  background: "rgba(0,0,0,0.74)",
  border: "1px solid rgba(255,255,255,0.2)",
  color: "#fff",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontSize: "16px",
  fontWeight: 800,
  boxShadow: "0 8px 18px rgba(0,0,0,0.28)",
};
const printModalThumbDeleteButtonStyle: React.CSSProperties = {
  position: "absolute",
  top: "8px",
  left: "8px",
  border: "none",
  background: "rgba(0,0,0,0.72)",
  color: "#fff",
  width: "34px",
  height: "34px",
  borderRadius: "999px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  boxShadow: "0 8px 16px rgba(0,0,0,0.28)",
};
const printModalThumbAddButtonStyle: React.CSSProperties = {
  position: "absolute",
  top: "8px",
  right: "8px",
  border: "none",
  background: "rgba(0,0,0,0.72)",
  color: "#fff",
  width: "34px",
  height: "34px",
  borderRadius: "999px",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: 0,
  fontSize: "26px",
  lineHeight: 1,
  boxShadow: "0 8px 16px rgba(0,0,0,0.28)",
};
const printPhotoButtonStyle = (
  active: boolean,
  compactRight = false
): React.CSSProperties => ({
  position: "absolute",
  top: "10px",
  right: compactRight ? "6px" : "12px",
  border: "none",
  background: "transparent",
  color: active ? "#ffd24a" : "rgba(255,255,255,0.97)",
  width: "30px",
  height: "30px",
  lineHeight: 1,
  cursor: "pointer",
  zIndex: 3,
  padding: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  filter: active
    ? "drop-shadow(0 2px 8px rgba(255,210,74,0.28))"
    : "drop-shadow(0 2px 8px rgba(0,0,0,0.75))",
});
const reorderModalOverlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "#000000",
  zIndex: 4000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px",
};
const reorderModalCardStyle: React.CSSProperties = {
  width: "min(1500px, 96vw)",
  maxHeight: "92vh",
  overflowY: "auto",
  borderRadius: "28px",
  border: "1px solid rgba(255,255,255,0.14)",
  background: "#0f1318",
  padding: "22px",
  boxShadow: "0 20px 60px rgba(0,0,0,0.42)",
};
const reorderModalHeaderStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "18px",
  marginBottom: "18px",
  flexWrap: "wrap",
};
const reorderModalTitleStyle: React.CSSProperties = {
  fontSize: "26px",
  fontWeight: 700,
  lineHeight: 1.1,
};
const reorderModalTextStyle: React.CSSProperties = {
  marginTop: "6px",
  fontSize: "14px",
  color: "rgba(255,255,255,0.6)",
};
const reorderModalDoneButtonStyle: React.CSSProperties = {
  height: "52px",
  padding: "0 24px",
  borderRadius: "999px",
  border: "none",
  background: "#ffffff",
  color: "#000000",
  fontSize: "15px",
  fontWeight: 700,
  cursor: "pointer",
};
const reorderModalGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))",
  gap: "16px",
  alignItems: "start",
};
const reorderModalItemStyle = (
  isDragging: boolean,
  isGold: boolean,
  isLocked: boolean
): React.CSSProperties => ({
  position: "relative",
  borderRadius: isDragging ? "12px" : "24px",
  border: isDragging
    ? "2px solid rgba(255,255,255,0.96)"
    : isGold
    ? "1px solid rgba(214,170,78,0.9)"
    : "1px solid rgba(255,255,255,0.1)",
  background: "#13181e",
  padding: "12px",
  cursor: isLocked ? "default" : isDragging ? "grabbing" : "grab",
  opacity: isDragging ? 0.5 : 1,
  boxShadow: isDragging ? "0 18px 40px rgba(0,0,0,0.38)" : "none",
  transition: "transform 0.2s ease, box-shadow 0.2s ease, opacity 0.2s ease",
  overflow: "hidden",
});
const reorderModalLayoutNumberStyle: React.CSSProperties = {
  marginBottom: "10px",
  fontSize: "15px",
  fontWeight: 700,
  color: "rgba(255,255,255,0.92)",
};
const reorderModalLayoutFrameStyle: React.CSSProperties = {
  borderRadius: "18px",
  overflow: "hidden",
  pointerEvents: "none",
};
const paginationWrapStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "10px",
  marginTop: "18px",
  flexWrap: "wrap",
};
const paginationArrowStyle = (disabled: boolean): React.CSSProperties => ({
  width: "42px",
  height: "42px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.16)",
  background: "transparent",
  color: disabled ? "rgba(255,255,255,0.28)" : "#fff",
  cursor: disabled ? "default" : "pointer",
  fontSize: "18px",
});
const paginationNumberStyle = (active: boolean): React.CSSProperties => ({
  minWidth: "42px",
  height: "42px",
  padding: "0 12px",
  borderRadius: "999px",
  border: active ? "none" : "1px solid rgba(255,255,255,0.16)",
  background: active ? "#fff" : "transparent",
  color: active ? "#000" : "#fff",
  cursor: "pointer",
  fontSize: "15px",
  fontWeight: active ? 700 : 500,
});
const paginationDotsStyle: React.CSSProperties = {
  width: "42px",
  textAlign: "center",
  color: "rgba(255,255,255,0.45)",
  fontSize: "18px",
};
const pageCoverStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "#000000",
  zIndex: 2500,
  pointerEvents: "none",
};
const viewerOverlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.98)",
  zIndex: 3000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "10px",
};
const viewerContentStyle: React.CSSProperties = {
  width: "calc(100vw - 20px)",
  maxWidth: "calc(100vw - 20px)",
  height: "calc(100vh - 20px)",
  maxHeight: "calc(100vh - 20px)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
const viewerImageWrapStyle: React.CSSProperties = {
  position: "relative",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  width: "auto",
  height: "auto",
  maxWidth: "calc(100vw - 20px)",
  maxHeight: "calc(100vh - 20px)",
};
const viewerImageHeartStyle = (active: boolean): React.CSSProperties => ({
  position: "absolute",
  top: "14px",
  left: "14px",
  width: "44px",
  height: "44px",
  borderRadius: "999px",
  border: "none",
  background: "rgba(0,0,0,0.42)",
  color: active ? "#ff6e92" : "#ffffff",
  cursor: "pointer",
  fontSize: "30px",
  lineHeight: 1,
  zIndex: 3,
  padding: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textShadow: "0 2px 10px rgba(0,0,0,0.65)",
  boxShadow: "0 8px 22px rgba(0,0,0,0.24)",
});
const viewerImagePrintStyle = (active: boolean): React.CSSProperties => ({
  position: "absolute",
  top: "18px",
  right: "18px",
  width: "34px",
  height: "34px",
  border: "none",
  background: "transparent",
  color: active ? "#ffd24a" : "#ffffff",
  cursor: "pointer",
  zIndex: 3,
  padding: 0,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  filter: active
    ? "drop-shadow(0 2px 10px rgba(255,210,74,0.32))"
    : "drop-shadow(0 2px 10px rgba(0,0,0,0.72))",
});
const viewerImageStyle: React.CSSProperties = {
  width: "auto",
  height: "auto",
  maxWidth: "calc(100vw - 20px)",
  maxHeight: "calc(100vh - 20px)",
  objectFit: "contain",
  display: "block",
};
const layoutViewerContentStyle: React.CSSProperties = {
  width: "min(calc(100vw - 20px), calc((100vh - 56px) * 1.42))",
  maxWidth: "calc(100vw - 20px)",
  maxHeight: "calc(100vh - 20px)",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "center",
  gap: "10px",
};
const layoutViewerTitleStyle: React.CSSProperties = {
  marginBottom: "14px",
  fontSize: "14px",
  lineHeight: 1.2,
  fontWeight: 400,
  color: "rgba(255,255,255,0.76)",
  textAlign: "center",
};
const layoutViewerFrameStyle: React.CSSProperties = {
  width: "100%",
  borderRadius: "28px",
  background: "#111",
  border: "1px solid rgba(255,255,255,0.12)",
  padding: "10px",
  boxShadow: "0 18px 46px rgba(0,0,0,0.42)",
};
const viewerArrowLeftStyle: React.CSSProperties = {
  position: "absolute",
  left: "18px",
  top: "50%",
  transform: "translateY(-50%)",
  width: "54px",
  height: "54px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "rgba(255,255,255,0.08)",
  color: "#fff",
  fontSize: "24px",
  cursor: "pointer",
};
const touchDragPreviewStyle = (
  x: number,
  y: number,
  width: number,
  height: number
): React.CSSProperties => ({
  position: "fixed",
  left: `${x - width / 2}px`,
  top: `${y - height / 2}px`,
  width: `${width}px`,
  height: `${height}px`,
  opacity: 0.56,
  borderRadius: "0",
  overflow: "hidden",
  pointerEvents: "none",
  zIndex: 3600,
  boxShadow: "none",
  border: "1px solid rgba(255,255,255,0.14)",
  background: "#111",
});
const touchDragPreviewImageStyle: React.CSSProperties = {
  width: "100%",
  height: "100%",
  objectFit: "cover",
  display: "block",
};
const viewerArrowRightStyle: React.CSSProperties = {
  position: "absolute",
  right: "18px",
  top: "50%",
  transform: "translateY(-50%)",
  width: "54px",
  height: "54px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.2)",
  background: "rgba(255,255,255,0.08)",
  color: "#fff",
  fontSize: "24px",
  cursor: "pointer",
};
const pickerOverlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.78)",
  zIndex: 4000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "20px",
};
const pickerCardStyle: React.CSSProperties = {
  width: "min(1040px, 96vw)",
  borderRadius: "28px",
  background: "#0f1318",
  border: "1px solid rgba(255,255,255,0.12)",
  padding: "24px",
};
const pickerTitleStyle: React.CSSProperties = {
  fontSize: "28px",
  fontWeight: "bold",
  marginBottom: "20px",
};
const pickerGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
  gap: "16px",
};
const pickerOptionStyle = (hovered: boolean): React.CSSProperties => ({
  borderRadius: "22px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "#151b22",
  color: "#fff",
  padding: "14px",
  textAlign: "left",
  cursor: "pointer",
  display: "grid",
  gap: "12px",
  transform: hovered ? "scale(1.03)" : "scale(1)",
  boxShadow: hovered ? "0 14px 28px rgba(0,0,0,0.26)" : "none",
  transition: "transform 0.16s ease, box-shadow 0.16s ease",
});
const pickerOptionTitleStyle: React.CSSProperties = {
  fontSize: "14px",
  fontWeight: "bold",
  textAlign: "center",
};
const pickerPreviewShellStyle: React.CSSProperties = {
  aspectRatio: "4913 / 3496",
  borderRadius: "18px",
  border: "1px solid rgba(255,255,255,0.1)",
  background: "#11161c",
  padding: "8px",
  display: "grid",
  gridTemplateColumns: "repeat(12, 1fr)",
  gridTemplateRows: "repeat(6, 1fr)",
  gap: "7px",
};
const pickerPreviewSlotStyle = (
  orientation: SlotOrientation
): React.CSSProperties => ({
  borderRadius: "10px",
  border: "1px dashed rgba(255,255,255,0.14)",
  background:
    orientation === "vertical"
      ? "rgba(130,170,255,0.18)"
      : orientation === "horizontal"
      ? "rgba(255,215,130,0.16)"
      : "rgba(255,255,255,0.14)",
});
const pickerCloseButtonStyle: React.CSSProperties = {
  marginTop: "20px",
  height: "50px",
  padding: "0 24px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.16)",
  background: "transparent",
  color: "#fff",
  cursor: "pointer",
};