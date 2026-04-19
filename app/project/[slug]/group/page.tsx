"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
type ProjectItem = {
  id: string;
  user_id: string;
  slug: string;
  title: string;
  group_photos_link: string;
  group_spreads: number;
  favorite_photos: string[];
  share_key: string | null;
  share_enabled: boolean | null;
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
type ActiveSlot = {
  layoutKey: string;
  slotKey: string;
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
  | "q3-3v";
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
const EXTRA_LAYOUT_SCOPE_TYPE = "group_extra";
const GROUP_VARIANT_SCOPE_TYPE = "group_variant";
const FAVORITE_SCOPE_TYPE = "group_favorite";
const FAVORITE_META_LAYOUT_KEY = "__favorite_meta__";
const FAVORITE_META_SLOT_KEY = "meta";
const GROUP_DONE_SCOPE_TYPE = "group_done";
const GROUP_DONE_LAYOUT_KEY = "__group_done__";
const GROUP_DONE_SLOT_KEY = "done";
const GROUP_ORDER_SCOPE_TYPE = "group_order";
const GROUP_HISTORY_META_SCOPE_TYPE = "group_history_meta";
const GROUP_HISTORY_MAIN_SCOPE_TYPE = "group_history_main";
const GROUP_HISTORY_EXTRA_SCOPE_TYPE = "group_history_extra";
const GROUP_HISTORY_VARIANT_SCOPE_TYPE = "group_history_variant";
const GROUP_HISTORY_ORDER_SCOPE_TYPE = "group_history_order";
const GALLERY_GAP = 12;
const MIN_PHOTOS_PER_PAGE = 50;
const MAX_VISIBLE_PAGES = 20;
function buildImageUrl(src: string) {
  return `/api/yandex-image?url=${encodeURIComponent(src)}`;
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
const SPREAD_VARIANTS: SpreadVariantCard[] = [
  {
    id: "grid-4h",
    title: "4 горизонтальных фото",
  },
  {
    id: "2h-1v",
    title: "2 горизонтальных и 1 вертикальная",
  },
  {
    id: "3v-1h",
    title: "3 вертикальных и 1 горизонтальная",
  },
  {
    id: "2v",
    title: "2 вертикальных",
  },
  {
    id: "1h-full",
    title: "1 горизонтальная во весь разворот",
  },
  {
    id: "2h-4v",
    title: "2 горизонтальных и 4 вертикальных",
  },
];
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
      title: "1-й групповой разворот",
      variant: "grid-4h",
      isExtra: false,
      slots: createQuarterSlots(quarterCount),
    });
  }
  for (let i = 0; i < fullCount; i += 1) {
    layouts.push({
      key: `group-layout-${layouts.length + 1}`,
      title: `${layouts.length + 1}-й групповой разворот`,
      variant: "grid-4h",
      isExtra: false,
      slots: createQuarterSlots(4),
    });
  }
  return layouts;
}
function buildGroupLayouts(
  groupSpreads: number,
  extraVariants: LayoutVariant[],
  variantOverrides: Record<string, LayoutVariant> = {}
): GroupLayout[] {
  const layouts = buildBaseGroupLayouts(groupSpreads).map((layout) => {
    const overrideVariant = variantOverrides[layout.key];
    if (!overrideVariant || overrideVariant === "grid-4h") {
      return layout;
    }
    return {
      ...layout,
      variant: overrideVariant,
      slots: createExtraVariantSlots(overrideVariant),
    };
  });
  const nextLayouts = [...layouts];
  for (const variant of extraVariants) {
    const index = nextLayouts.length + 1;
    nextLayouts.push({
      key: `group-layout-${index}`,
      title: `${index}-й групповой разворот`,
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
export default function GroupProjectPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = String(params.slug || "");
  const sharedMode = searchParams.get("shared") === "1";
  const sharedToken = (searchParams.get("token") || "").trim();
  useEffect(() => {
    if (!slug) return;
    if (typeof window === "undefined") return;
    const isPhone =
      window.matchMedia("(max-width: 900px)").matches &&
      window.matchMedia("(pointer: coarse)").matches;
    if (!isPhone) return;
    const search = window.location.search || "";
    router.replace(`/project/${encodeURIComponent(slug)}/group-mobile${search}`);
  }, [slug, router]);
  const [loading, setLoading] = useState(true);
  const [loadingPhotos, setLoadingPhotos] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingFavorites, setSavingFavorites] = useState(false);
  const [savingSelectionDone, setSavingSelectionDone] = useState(false);
  const [addingSpread, setAddingSpread] = useState(false);
  const [project, setProject] = useState<ProjectItem | null>(null);
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [photosError, setPhotosError] = useState("");
  const [accessErrorText, setAccessErrorText] = useState("");
  const [activeSlot, setActiveSlot] = useState<ActiveSlot>(null);
  const [selections, setSelections] = useState<Record<string, SelectionRow>>({});
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [layoutViewerKey, setLayoutViewerKey] = useState<string | null>(null);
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
  const [hoveredVariantId, setHoveredVariantId] = useState<LayoutVariant | null>(null);
  const [isLayoutsDragging, setIsLayoutsDragging] = useState(false);
  const [layoutOrderKeys, setLayoutOrderKeys] = useState<string[]>([]);
  const [isReorderModalOpen, setIsReorderModalOpen] = useState(false);
  const [reorderDraftKeys, setReorderDraftKeys] = useState<string[]>([]);
  const [draggedLayoutKey, setDraggedLayoutKey] = useState<string | null>(null);
  const [photoOrientations, setPhotoOrientations] = useState<
    Record<string, PhotoOrientation>
  >({});
  const [photoRatios, setPhotoRatios] = useState<Record<string, number>>({});
  const [hoveredPhotoKey, setHoveredPhotoKey] = useState<string | null>(null);
  const [draggedPhotoKey, setDraggedPhotoKey] = useState<string | null>(null);
  const [dragOverSlotKey, setDragOverSlotKey] = useState<string | null>(null);
  const [galleryWidth, setGalleryWidth] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [layoutsOverflow, setLayoutsOverflow] = useState(false);
  const [runningAutoArrange, setRunningAutoArrange] = useState(false);
  const [clearingLayouts, setClearingLayouts] = useState(false);
  const [autoArrangeDialog, setAutoArrangeDialog] = useState<{
    overflowCount: number;
    favoriteCount: number;
  } | null>(null);
  const layoutsScrollRef = useRef<HTMLDivElement | null>(null);
  const galleryWrapRef = useRef<HTMLDivElement | null>(null);
  const stickySectionRef = useRef<HTMLDivElement | null>(null);
  const initialGroupSpreadsRef = useRef<number | null>(null);
  const initialLayoutCountRef = useRef<number>(0);
  const dragPreviewRef = useRef<HTMLDivElement | null>(null);
  const reorderDragPreviewRef = useRef<HTMLDivElement | null>(null);
  const reorderLastSwapAtRef = useRef(0);
  const favoriteSeedIdsRef = useRef<string[]>([]);
  const favoritesLoadedRef = useRef(false);
  const layoutScrollPointerDownRef = useRef(false);
  const layoutScrollDidMoveRef = useRef(false);
  const layoutScrollStartXRef = useRef(0);
  const layoutScrollStartLeftRef = useRef(0);
  const suppressLayoutClickRef = useRef(false);
  const currentPageRef = useRef(1);
  const layouts = useMemo(
    () =>
      buildGroupLayouts(
        project?.group_spreads || 0,
        extraSpreadRows.map((item) => item.variant),
        layoutVariantRows
      ),
    [project?.group_spreads, extraSpreadRows, layoutVariantRows]
  );
  const orderedLayouts = useMemo(() => {
    const map = new Map(layouts.map((layout) => [layout.key, layout]));
    const orderedKeys = [
      ...layoutOrderKeys.filter((key) => map.has(key)),
      ...layouts.map((layout) => layout.key).filter((key) => !layoutOrderKeys.includes(key)),
    ];
    return orderedKeys
      .map((key, index) => {
        const layout = map.get(key);
        if (!layout) return null;
        return {
          ...layout,
          title: `${index + 1}-й групповой разворот`,
        };
      })
      .filter((layout): layout is GroupLayout => Boolean(layout));
  }, [layouts, layoutOrderKeys]);
  const reorderModalLayouts = useMemo(() => {
    const map = new Map(orderedLayouts.map((layout) => [layout.key, layout]));
    const sourceKeys = reorderDraftKeys.length
      ? reorderDraftKeys
      : orderedLayouts.map((layout) => layout.key);
    return sourceKeys
      .map((key, index) => {
        const layout = map.get(key);
        if (!layout) return null;
        return {
          ...layout,
          title: `${index + 1}-й групповой разворот`,
        };
      })
      .filter((layout): layout is GroupLayout => Boolean(layout));
  }, [orderedLayouts, reorderDraftKeys]);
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
  const currentLayoutIndex = layoutViewerKey
    ? orderedLayouts.findIndex((item) => item.key === layoutViewerKey)
    : -1;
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
  function isGoldPosition(index: number) {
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
  function handlePhotoDragStart(
    event: React.DragEvent<HTMLDivElement>,
    photo: GalleryPhoto
  ) {
    const usage = getPhotoUsage(photo.photoKey);
    if (usage) {
      event.preventDefault();
      alert("Одно и то же фото нельзя использовать дважды");
      return;
    }
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", photo.photoKey);
    const preview = document.createElement("div");
    preview.style.position = "fixed";
    preview.style.left = "-9999px";
    preview.style.top = "-9999px";
    preview.style.width = "220px";
    preview.style.height = "150px";
    preview.style.borderRadius = "18px";
    preview.style.overflow = "hidden";
    preview.style.opacity = "0.72";
    preview.style.boxShadow = "0 16px 40px rgba(0,0,0,0.42)";
    preview.style.background = "#0f1318";
    preview.style.border = "1px solid rgba(255,255,255,0.12)";
    const img = document.createElement("img");
    img.src = buildImageUrl(photo.src);
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.objectFit = "cover";
    img.draggable = false;
    preview.appendChild(img);
    document.body.appendChild(preview);
    dragPreviewRef.current = preview;
    event.dataTransfer.setDragImage(preview, 110, 75);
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
    const target = event.target as HTMLElement | null;
    if (target?.closest("button")) return;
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
    const normalizedOrderKeys = uniqueStrings(nextOrderKeys);
    const { error: deleteError } = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: project.id,
        scope_type: GROUP_ORDER_SCOPE_TYPE,
        scope_key: "main",
      });
    if (deleteError) {
      console.error("Ошибка сохранения порядка разворотов:", deleteError);
      return false;
    }
    const rows = normalizedOrderKeys.map((layoutKey, index) => ({
      project_id: project.id,
      scope_type: GROUP_ORDER_SCOPE_TYPE,
      scope_key: "main",
      layout_key: layoutKey,
      slot_key: String(index + 1).padStart(4, "0"),
      photo_name: "order",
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
    const normalizedOrderKeys = uniqueStrings(nextOrderKeys);
    if (getInitialQuarterCount() > 0 && normalizedOrderKeys.includes("group-layout-1")) {
      const withoutFractional = normalizedOrderKeys.filter((key) => key !== "group-layout-1");
      normalizedOrderKeys.splice(0, normalizedOrderKeys.length, "group-layout-1", ...withoutFractional);
    }
    setLayoutOrderKeys(normalizedOrderKeys);
    const saved = await persistLayoutOrder(normalizedOrderKeys);
    if (!saved) {
      setLayoutOrderKeys(previousOrderKeys);
      return false;
    }
    return true;
  }
  function openReorderModal() {
    setReorderDraftKeys(orderedLayouts.map((layout) => layout.key));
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
    return layout.isExtra;
  }
  function canReplaceLayout(_layout: GroupLayout) {
    return true;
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
    const layout = orderedLayouts.find((item) => item.key === layoutKey);
    if (layout && isFractionalFirstLayout(layout)) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", layoutKey);
    const preview = (event.currentTarget.cloneNode(true) as HTMLDivElement);
    preview.style.position = 'fixed';
    preview.style.left = '-9999px';
    preview.style.top = '-9999px';
    preview.style.width = `${event.currentTarget.offsetWidth}px`;
    preview.style.height = `${event.currentTarget.offsetHeight}px`;
    preview.style.opacity = '0.5';
    preview.style.pointerEvents = 'none';
    document.body.appendChild(preview);
    reorderDragPreviewRef.current = preview;
    event.dataTransfer.setDragImage(preview, event.currentTarget.offsetWidth / 2, event.currentTarget.offsetHeight / 2);
    setDraggedLayoutKey(layoutKey);
    reorderLastSwapAtRef.current = 0;
  }
  function handleReorderDragOver(
    event: React.DragEvent<HTMLDivElement>,
    layoutKey: string
  ) {
    const targetLayout = orderedLayouts.find((item) => item.key === layoutKey);
    const draggedLayout = orderedLayouts.find((item) => item.key === draggedLayoutKey);
    if (!draggedLayoutKey || draggedLayoutKey === layoutKey) return;
    if ((targetLayout && isFractionalFirstLayout(targetLayout)) || (draggedLayout && isFractionalFirstLayout(draggedLayout))) return;
    event.preventDefault();
    const now = Date.now();
    if (now - reorderLastSwapAtRef.current < 160) return;
    reorderLastSwapAtRef.current = now;
    setReorderDraftKeys((prev) => {
      const sourceKeys = prev.length ? [...prev] : orderedLayouts.map((item) => item.key);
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
      : orderedLayouts.map((layout) => layout.key);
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
        scope_key: "main",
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
            scope_key: "main",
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
              scope_key: "main",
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
        scope_key: "main",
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
        scope_key: "main",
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
          scope_key: "main",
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
          scope_key: "main",
          layout_key: layout.key,
        }),
      supabase
        .from("layout_selections")
        .delete()
        .match({
          project_id: project.id,
          scope_type: GROUP_VARIANT_SCOPE_TYPE,
          scope_key: "main",
          layout_key: layout.key,
        }),
      supabase
        .from("layout_selections")
        .delete()
        .match({
          project_id: project.id,
          scope_type: GROUP_ORDER_SCOPE_TYPE,
          scope_key: "main",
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
            scope_key: "main",
            layout_key: oldLayoutKey,
          }),
        supabase
          .from("layout_selections")
          .update({ layout_key: tempLayoutKey })
          .match({
            project_id: project.id,
            scope_type: GROUP_VARIANT_SCOPE_TYPE,
            scope_key: "main",
            layout_key: oldLayoutKey,
          }),
        supabase
          .from("layout_selections")
          .update({ layout_key: tempLayoutKey })
          .match({
            project_id: project.id,
            scope_type: GROUP_ORDER_SCOPE_TYPE,
            scope_key: "main",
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
            scope_key: "main",
            layout_key: tempLayoutKey,
          }),
        supabase
          .from("layout_selections")
          .update({ layout_key: newLayoutKey })
          .match({
            project_id: project.id,
            scope_type: GROUP_VARIANT_SCOPE_TYPE,
            scope_key: "main",
            layout_key: tempLayoutKey,
          }),
        supabase
          .from("layout_selections")
          .update({ layout_key: newLayoutKey })
          .match({
            project_id: project.id,
            scope_type: GROUP_ORDER_SCOPE_TYPE,
            scope_key: "main",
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

    const planningLayouts: GroupLayout[] = orderedLayouts.map((layout) => ({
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

    let createdExtraLayouts = 0;

    while (
      allowCreateExtraLayouts &&
      remainingPhotos.length > 0 &&
      createdExtraLayouts < maxExtraLayouts
    ) {
      createdExtraLayouts += 1;

      const extraLayout: GroupLayout = {
        key: `__new_extra_${createdExtraLayouts}`,
        title: `${planningLayouts.length + createdExtraLayouts}-й групповой разворот`,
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
        scope_key: "main",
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

    if (Object.keys(selections).length > 0) {
      alert("Авторасстановка избранного работает только когда все развороты пустые");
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
      setAutoArrangeDialog({
        overflowCount: planResult.overflowCount,
        favoriteCount: planResult.sourcePhotos.length,
      });
      return;
    }

    setAutoArrangeDialog(null);
    setRunningAutoArrange(true);

    const resetDoneOk = await resetGroupDoneStatus();

    if (!resetDoneOk) {
      setRunningAutoArrange(false);
      alert("Не удалось подготовить авторасстановку");
      return;
    }

    const protectedBaseCount = Math.max(
      1,
      initialLayoutCountRef.current || buildBaseGroupLayouts(project.group_spreads || 0).length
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
      } else {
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
          scope_key: "main",
          layout_key: realLayoutKey,
          slot_key: assignment.slotKey,
          photo_name: assignment.photo.name,
          photo_src: assignment.photo.photoKey,
          photo_full_src: assignment.photo.photoKey,
        });
      }
    }

    const deleteSelectionsResult = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: project.id,
        scope_type: "group",
        scope_key: "main",
      });

    if (deleteSelectionsResult.error) {
      console.error("Ошибка авторасстановки избранного:", deleteSelectionsResult.error);
      setRunningAutoArrange(false);
      alert("Не удалось авторасставить фото");
      return;
    }

    const deleteBaseVariantsResult = await supabase
      .from("layout_selections")
      .delete()
      .match({
        project_id: project.id,
        scope_type: GROUP_VARIANT_SCOPE_TYPE,
        scope_key: "main",
      });

    if (deleteBaseVariantsResult.error) {
      console.error("Ошибка авторасстановки избранного:", deleteBaseVariantsResult.error);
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
            scope_key: "main",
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
          scope_key: "main",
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

    const nextSelectionsMap: Record<string, SelectionRow> = {};

    for (const row of insertedSelections) {
      nextSelectionsMap[getSelectionKey(row.layout_key, row.slot_key)] = row;
    }

    setSelections(nextSelectionsMap);
    setLayoutVariantRows(nextBaseVariantRows);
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

    const [deleteSelectionsResult, deleteBaseVariantsResult, deleteExtraRowsResult, deleteOrderResult] =
      await Promise.all([
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: "group",
            scope_key: "main",
          }),
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: GROUP_VARIANT_SCOPE_TYPE,
            scope_key: "main",
          }),
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: EXTRA_LAYOUT_SCOPE_TYPE,
            scope_key: "main",
          }),
        supabase
          .from("layout_selections")
          .delete()
          .match({
            project_id: project.id,
            scope_type: GROUP_ORDER_SCOPE_TYPE,
            scope_key: "main",
          }),
      ]);

    const failedResult = [
      deleteSelectionsResult,
      deleteBaseVariantsResult,
      deleteExtraRowsResult,
      deleteOrderResult,
    ].find((item) => item.error);

    if (failedResult?.error) {
      console.error("Ошибка очистки выбора:", failedResult.error);
      setClearingLayouts(false);
      alert("Не удалось очистить выбор");
      return;
    }

    setSelections({});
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
  const filteredPhotos = useMemo(() => {
    return photos.filter((photo) => {
      if (showFavoritesOnly && !favoriteIds.includes(photo.photoKey)) {
        return false;
      }
      if (showUsedOnly && !usedPhotoIds.has(photo.photoKey)) {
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
    showHorizontalOnly,
    showVerticalOnly,
    usedPhotoIds,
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
  const layoutViewer = layoutViewerKey
    ? orderedLayouts.find((item) => item.key === layoutViewerKey) || null
    : null;
  const pickerTargetLayout = layoutVariantTargetKey
    ? orderedLayouts.find((item) => item.key === layoutVariantTargetKey) || null
    : null;
  const pickerVariants = pickerTargetLayout
    ? getAvailableVariantCardsForLayout(pickerTargetLayout)
    : SPREAD_VARIANTS;
  const requiredSelectionKeys = useMemo(
    () =>
      orderedLayouts.flatMap((layout) =>
        layout.slots.map((slot) => getSelectionKey(layout.key, slot.slotKey))
      ),
    [orderedLayouts]
  );
  const hasUnfilledSlots = requiredSelectionKeys.some((key) => !selections[key]);
  const canMarkGroupDone = requiredSelectionKeys.length > 0 && !hasUnfilledSlots;
  const hasAnyPlacedPhotos = Object.keys(selections).length > 0;
  async function loadSelections(projectId: string) {
    const { data, error } = await supabase
      .from("layout_selections")
      .select("id, layout_key, slot_key, photo_name, photo_src, photo_full_src")
      .eq("project_id", projectId)
      .eq("scope_type", "group")
      .eq("scope_key", "main");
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
      .eq("scope_key", "main");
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
      .eq("scope_key", "main");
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
      .eq("scope_key", "main");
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
  async function loadFavorites(projectId: string, fallbackFavorites: string[]) {
    const backupFavorites = uniqueStrings(fallbackFavorites);
    const { data, error } = await supabase
      .from("layout_selections")
      .select("layout_key, slot_key, photo_src, photo_full_src")
      .eq("project_id", projectId)
      .eq("scope_type", FAVORITE_SCOPE_TYPE)
      .eq("scope_key", "main");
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
  async function loadPhotos(publicKey: string) {
    if (!publicKey) {
      setPhotos([]);
      setPhotosError("У проекта нет ссылки на групповые фото");
      return;
    }
    setLoadingPhotos(true);
    setPhotosError("");
    try {
      const res = await fetch(
        `/api/yandex-browser?mode=collect-photos&publicKey=${encodeURIComponent(publicKey)}`,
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
        ? json.photos.filter(
            (item: GalleryPhoto) =>
              item?.src &&
              (item?.fullSrc || item?.src) &&
              item?.photoKey
          )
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
    const snapshotKey = `snapshot-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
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
          .eq("scope_key", "main");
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
      if (requiredSelectionKeys.length === 0) {
        alert("Сначала добавь и заполни хотя бы один групповой разворот");
        return;
      }
      if (hasUnfilledSlots) {
        alert("Сначала заполни все слоты в групповых разворотах");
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
          scope_key: "main",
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
            scope_key: "main",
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
        scope_key: "main",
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
      scope_key: "main",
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
        scope_key: "main",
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
  async function createExtraSpread(variant: LayoutVariant) {
    if (!project || addingSpread) return;
    setAddingSpread(true);
    const storageKey = `extra-layout-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;
    const { data, error } = await supabase
      .from("layout_selections")
      .insert({
        project_id: project.id,
        scope_type: EXTRA_LAYOUT_SCOPE_TYPE,
        scope_key: "main",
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
      console.error("Ошибка добавления общего разворота:", error);
      alert("Не удалось добавить общий разворот");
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
  }
  function handleAddGroupSpread() {
    setIsSpreadPickerOpen(true);
  }
  useEffect(() => {
    async function loadProject() {
      setAccessErrorText("");

      const { data, error } = await supabase
        .from("projects")
        .select(
          "id, user_id, slug, title, group_photos_link, group_spreads, favorite_photos, share_key, share_enabled"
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

      const { data: authData } = await supabase.auth.getUser();
      const currentUserId = authData.user?.id || "";
      const isOwner = Boolean(currentUserId) && currentUserId === prepared.user_id;

      let hasSharedAccess = false;

      if (!isOwner && sharedMode && sharedToken) {
        try {
          const res = await fetch(
            `/api/public-group/${encodeURIComponent(sharedToken)}`,
            { cache: "no-store" }
          );

          const json = await res.json();

          hasSharedAccess =
            res.ok &&
            !json?.requires_pin &&
            json?.project?.slug === prepared.slug;
        } catch (accessError) {
          console.error("Ошибка проверки публичного доступа:", accessError);
        }
      }

      if (!isOwner && !hasSharedAccess) {
        setAccessErrorText("Ссылка недействительна");
        setLoading(false);
        return;
      }

      if (initialGroupSpreadsRef.current === null) {
        initialGroupSpreadsRef.current = Number(prepared.group_spreads) || 0;
        initialLayoutCountRef.current = buildBaseGroupLayouts(
          initialGroupSpreadsRef.current
        ).length;
      }

      favoritesLoadedRef.current = false;
      favoriteSeedIdsRef.current = [];

      setProject(prepared);
      setFavoriteIds([]);
      setLoading(false);

      await Promise.all([
        loadSelections(prepared.id),
        loadExtraSpreads(prepared.id),
        loadLayoutVariants(prepared.id),
        loadLayoutOrder(prepared.id),
        loadFavorites(prepared.id, prepared.favorite_photos),
        loadGroupSelectionDone(prepared.id),
        loadPhotos(prepared.group_photos_link),
      ]);
    }

    loadProject();
  }, [slug, sharedMode, sharedToken]);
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
          if (row.scope_type === EXTRA_LAYOUT_SCOPE_TYPE && row.scope_key === "main") {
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
          if (row.scope_type === GROUP_VARIANT_SCOPE_TYPE && row.scope_key === "main") {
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
          if (row.scope_type === GROUP_ORDER_SCOPE_TYPE && row.scope_key === "main") {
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
          if (row.scope_type === GROUP_DONE_SCOPE_TYPE && row.scope_key === "main") {
            if (
              row.layout_key !== GROUP_DONE_LAYOUT_KEY ||
              row.slot_key !== GROUP_DONE_SLOT_KEY
            ) {
              return;
            }
            setGroupSelectionDone(payload.eventType !== "DELETE");
            return;
          }
          if (row.scope_type === FAVORITE_SCOPE_TYPE && row.scope_key === "main") {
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
          if (row.scope_type !== "group" || row.scope_key !== "main") {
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
            group_spreads?: number;
            share_key?: string | null;
            share_enabled?: boolean | null;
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
                  group_spreads:
                    typeof row.group_spreads === "number"
                      ? row.group_spreads
                      : prev.group_spreads,
                  share_key:
                    typeof row.share_key === "string" || row.share_key === null
                      ? row.share_key
                      : prev.share_key,
                  share_enabled:
                    typeof row.share_enabled === "boolean" ||
                    row.share_enabled === null
                      ? row.share_enabled
                      : prev.share_enabled,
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
  }, [showFavoritesOnly, showUsedOnly, showHorizontalOnly, showVerticalOnly]);
  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);
  useEffect(() => {
    if (currentPageRef.current === currentPage) {
      return;
    }
    currentPageRef.current = currentPage;
    const frame = window.requestAnimationFrame(() => {
      if (!galleryWrapRef.current) {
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
  }, [currentPage]);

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
    document.body.style.cursor = isLayoutsDragging ? 'grabbing' : '';
    document.body.style.userSelect = isLayoutsDragging ? 'none' : '';
    return () => {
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
        if (event.key === "ArrowRight" && currentLayoutIndex < orderedLayouts.length - 1) {
          setLayoutViewerKey(orderedLayouts[currentLayoutIndex + 1].key);
        }
        if (event.key === "ArrowLeft" && currentLayoutIndex > 0) {
          setLayoutViewerKey(orderedLayouts[currentLayoutIndex - 1].key);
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
  }, [viewerIndex, filteredPhotos.length, layoutViewerKey, currentLayoutIndex, orderedLayouts]);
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
  }, [layouts.length, project?.group_spreads]);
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
  }, [currentPage, showFavoritesOnly, filteredPhotos.length]);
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
    return (
      <div style={layoutShellStyle(large)}>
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
                          setActiveSlot({
                            layoutKey: layout.key,
                            slotKey: slot.slotKey,
                          });
                        }}
                        style={iconButtonStyle}
                        title="Заменить"
                      >
                        ↻
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removePhotoFromSlot(layout.key, slot.slotKey);
                        }}
                        style={deleteIconButtonStyle}
                        title="Удалить"
                      >
                        ✕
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
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <main style={pageStyle} onClick={handlePageBackgroundClick}>
      <div ref={stickySectionRef} style={stickySectionStyle}>
        <div style={topStickyRowStyle}>
          <div style={sideControlsColumnStyle}>
            <div style={sideControlTopCardStyle}>
              <div style={sideTopBlockStyle}>
                <div style={sideTitleStyle}>Групповые развороты</div>
                {(saving || savingFavorites || savingSelectionDone || runningAutoArrange || clearingLayouts) && (
                  <div style={sideStatusStyle}>
                    {runningAutoArrange
                      ? "Расставляю..."
                      : clearingLayouts
                      ? "Очищаю..."
                      : "Сохраняю..."}
                  </div>
                )}
              </div>
              <div style={sideMiddleBlockStyle}>
                <button
                  onClick={toggleGroupSelectionDone}
                  disabled={!groupSelectionDone && !canMarkGroupDone}
                  style={{
                    ...favoriteToggleWrapStyle,
                    opacity: !groupSelectionDone && !canMarkGroupDone ? 0.45 : 1,
                    cursor: !groupSelectionDone && !canMarkGroupDone ? "not-allowed" : "pointer",
                  }}
                  title={
                    !groupSelectionDone && !canMarkGroupDone
                      ? requiredSelectionKeys.length === 0
                        ? "Сначала добавь и заполни разворот"
                        : "Сначала заполни все слоты"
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
                  <div
                    key={layout.key}
                    data-stop-clear="true"
                    style={smallLayoutCardStyle(
                      isHovered,
                      hideHoverTools,
                      false,
                      false,
                      isGoldPosition(index)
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
                          openReplaceLayoutPicker(layout.key);
                        }}
                        style={layoutReplaceButtonStyle}
                        title="Замена комбинации"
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
                        title="Удалить групповой разворот"
                      >
                        🗑
                      </button>
                    )}
                    {renderLayout(layout, false)}
                  </div>
                );
              })}
              <button
                onClick={() => {
                  setLayoutVariantTargetKey(null);
                  handleAddGroupSpread();
                }}
                disabled={addingSpread}
                style={addSpreadCardStyle}
                title="Добавить общий разворот"
              >
                <span style={{ fontSize: "34px", lineHeight: 1 }}>+</span>
                <span
                  style={{
                    fontSize: "15px",
                    lineHeight: 1.25,
                    textAlign: "center",
                  }}
                >
                  {addingSpread ? "Добавляю..." : "Добавить общий разворот"}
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
                    onClick={() => applyAutoArrangeFavorites(false)}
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
                        ? "Авторасстановка доступна только когда все развороты пустые"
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
            {showFavoritesOnly ? "В избранном пока пусто" : "Фото не найдены"}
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
                          {isUsed && <div style={usedBadgeStyle}>В макете</div>}
                          <img
                            src={buildImageUrl(photo.src)}
                            alt={photo.name}
                            loading="lazy"
                            onLoad={(event) => handlePhotoLoad(photo.photoKey, event)}
                            onClick={() => setViewerIndex(globalIndex)}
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
          <div onClick={(e) => e.stopPropagation()} style={viewerContentStyle}>
            <div style={viewerImageWrapStyle}>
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
      {layoutViewer && (
        <div onClick={() => setLayoutViewerKey(null)} style={viewerOverlayStyle}>
          {currentLayoutIndex > 0 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLayoutViewerKey(orderedLayouts[currentLayoutIndex - 1].key);
              }}
              style={viewerArrowLeftStyle}
            >
              ←
            </button>
          )}
          <div onClick={(e) => e.stopPropagation()} style={layoutViewerContentStyle}>
            <div style={layoutViewerFrameStyle}>{renderLayout(layoutViewer, true)}</div>
          </div>
          {currentLayoutIndex < orderedLayouts.length - 1 && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setLayoutViewerKey(orderedLayouts[currentLayoutIndex + 1].key);
              }}
              style={viewerArrowRightStyle}
            >
              →
            </button>
          )}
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
                    style={reorderModalItemStyle(isDragging, isGoldPosition(index), isLocked)}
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
      {autoArrangeDialog && (
        <div
          onClick={() => setAutoArrangeDialog(null)}
          style={autoArrangeDialogOverlayStyle}
        >
          <div
            onClick={(event) => event.stopPropagation()}
            style={autoArrangeDialogCardStyle}
          >
            <div style={autoArrangeDialogTitleStyle}>Не хватает мест на разворотах</div>
            <div style={autoArrangeDialogTextStyle}>
              Вами выбрано больше фотографий, чем доступно мест на разворотах вы можете
              добавить дополнительные общие развороты или изменить выбор.
            </div>
            <div style={autoArrangeDialogMetaStyle}>
              Выбрано фото: {autoArrangeDialog.favoriteCount}. Не хватает мест: {autoArrangeDialog.overflowCount}.
            </div>
            <div style={autoArrangeDialogButtonsStyle}>
              <button
                onClick={() => setAutoArrangeDialog(null)}
                style={autoArrangeDialogSecondaryButtonStyle}
              >
                Изменить выбор
              </button>
              <button
                onClick={() => applyAutoArrangeFavorites(false, true)}
                style={autoArrangeDialogTertiaryButtonStyle}
              >
                Расставить без увеличения разворотов
              </button>
              <button
                onClick={() => applyAutoArrangeFavorites(true)}
                style={autoArrangeDialogPrimaryButtonStyle}
              >
                Добавить общие развороты
              </button>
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
      `}</style>
    </main>
  );
}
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
  gridTemplateRows: "1fr 1fr",
  gap: "10px",
  height: "246px",
};
const sideControlTopCardStyle: React.CSSProperties = {
  borderRadius: "24px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "#12171c",
  padding: "14px 14px 12px",
  display: "grid",
  gridTemplateRows: "auto 1fr",
  gap: "10px",
  minHeight: 0,
};
const sideControlBottomCardStyle: React.CSSProperties = {
  borderRadius: "24px",
  border: "1px solid rgba(255,255,255,0.08)",
  background: "#12171c",
  padding: "12px 14px",
  display: "grid",
  alignContent: "stretch",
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
  alignContent: "center",
  justifyItems: "stretch",
  minHeight: 0,
};
const sideCompactToggleListStyle: React.CSSProperties = {
  display: "grid",
  gap: "7px",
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
  isGold: boolean
): React.CSSProperties => ({
  width: "338px",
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
  right: "60px",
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
};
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
const layoutShellStyle = (large: boolean): React.CSSProperties => ({
  aspectRatio: "4913 / 3496",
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
  width: "28px",
  height: "28px",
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
  top: "8px",
  right: "8px",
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
  boxShadow: hovered && !disabled ? "0 6px 18px rgba(0,0,0,0.28)" : "none",
});
const usedBadgeStyle: React.CSSProperties = {
  position: "absolute",
  top: "8px",
  left: "50%",
  transform: "translateX(-50%)",
  padding: "5px 10px",
  borderRadius: "999px",
  background: "rgba(0,0,0,0.62)",
  color: "#fff",
  fontSize: "12px",
  fontWeight: 700,
  letterSpacing: "0.2px",
  zIndex: 2,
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
  borderRadius: "24px",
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
const autoArrangeDialogOverlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.8)",
  zIndex: 4200,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "20px",
};
const autoArrangeDialogCardStyle: React.CSSProperties = {
  width: "min(720px, 96vw)",
  borderRadius: "28px",
  background: "#0f1318",
  border: "1px solid rgba(255,255,255,0.12)",
  padding: "24px",
  boxShadow: "0 22px 60px rgba(0,0,0,0.4)",
};
const autoArrangeDialogTitleStyle: React.CSSProperties = {
  fontSize: "30px",
  fontWeight: "bold",
  marginBottom: "14px",
  lineHeight: 1.15,
};
const autoArrangeDialogTextStyle: React.CSSProperties = {
  fontSize: "18px",
  lineHeight: 1.5,
  color: "rgba(255,255,255,0.86)",
};
const autoArrangeDialogMetaStyle: React.CSSProperties = {
  marginTop: "14px",
  fontSize: "14px",
  color: "rgba(255,255,255,0.58)",
};
const autoArrangeDialogButtonsStyle: React.CSSProperties = {
  marginTop: "24px",
  display: "flex",
  gap: "12px",
  flexWrap: "wrap",
};
const autoArrangeDialogSecondaryButtonStyle: React.CSSProperties = {
  flex: 1,
  minWidth: "220px",
  height: "52px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.18)",
  background: "transparent",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: 700,
  cursor: "pointer",
  padding: "0 18px",
};
const autoArrangeDialogTertiaryButtonStyle: React.CSSProperties = {
  flex: 1,
  minWidth: "220px",
  height: "52px",
  borderRadius: "999px",
  border: "1px solid rgba(255,255,255,0.12)",
  background: "#2b3138",
  color: "#ffffff",
  fontSize: "15px",
  fontWeight: 700,
  cursor: "pointer",
  padding: "0 18px",
};
const autoArrangeDialogPrimaryButtonStyle: React.CSSProperties = {
  flex: 1,
  minWidth: "220px",
  height: "52px",
  borderRadius: "999px",
  border: "none",
  background: "#ffffff",
  color: "#000000",
  fontSize: "15px",
  fontWeight: 700,
  cursor: "pointer",
  padding: "0 18px",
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
  background: "rgba(0,0,0,0.96)",
  zIndex: 3000,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "28px",
};
const viewerContentStyle: React.CSSProperties = {
  width: "min(1480px, calc(100vw - 240px))",
  maxWidth: "calc(100vw - 240px)",
  display: "grid",
  alignItems: "center",
  justifyItems: "center",
};
const viewerImageWrapStyle: React.CSSProperties = {
  position: "relative",
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  maxWidth: "100%",
  maxHeight: "84vh",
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
const viewerImageStyle: React.CSSProperties = {
  maxWidth: "100%",
  maxHeight: "84vh",
  objectFit: "contain",
  display: "block",
};
const layoutViewerContentStyle: React.CSSProperties = {
  width: "min(1320px, 92vw)",
  maxWidth: "92vw",
  maxHeight: "88vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
};
const layoutViewerFrameStyle: React.CSSProperties = {
  width: "100%",
  borderRadius: "28px",
  background: "#111",
  border: "1px solid rgba(255,255,255,0.12)",
  padding: "16px",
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