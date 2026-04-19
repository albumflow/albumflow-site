import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
export const runtime = "nodejs";
type ProjectRow = {
  id: string;
  user_id: string;
  project_number: number;
  school_name: string;
  class_name: string;
  group_spreads: number;
};
type SelectionRow = {
  layout_key: string;
  slot_key: string;
  photo_name: string | null;
};
type OrderRow = {
  layout_key: string | null;
  slot_key: string | null;
};
type LayoutVariant =
  | "grid-4h"
  | "2h-1v"
  | "3v-1h"
  | "2v"
  | "1h-full"
  | "2h-4v"
  | "q1-2v"
  | "q2-1v-full"
  | "q2-1h-top-2v-bottom"
  | "q3-1v-right-1h-left-bottom"
  | "q3-2h-2v-left-bottom"
  | "q3-3v";
function padProjectNumber(num: number) {
  return String(num || 0).padStart(3, "0");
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
function normalizeLayoutVariant(
  value: string | null | undefined
): LayoutVariant {
  if (value === "2h-1v") return value;
  if (value === "3v-1h") return value;
  if (value === "2v") return value;
  if (value === "1h-full") return value;
  if (value === "2h-4v") return value;
  if (value === "q1-2v") return value;
  if (value === "q2-1v-full") return value;
  if (value === "q2-1h-top-2v-bottom") return value;
  if (value === "q3-1v-right-1h-left-bottom") return value;
  if (value === "q3-2h-2v-left-bottom") return value;
  if (value === "q3-3v") return value;
  return "grid-4h";
}
function createExtraVariantSlots(variant: LayoutVariant): string[] {
  if (variant === "q1-2v") {
    return ["slot-1", "slot-2"];
  }
  if (variant === "q2-1v-full") {
    return ["slot-1"];
  }
  if (variant === "q2-1h-top-2v-bottom") {
    return ["slot-1", "slot-2", "slot-3"];
  }
  if (variant === "q3-1v-right-1h-left-bottom") {
    return ["slot-1", "slot-2"];
  }
  if (variant === "q3-2h-2v-left-bottom") {
    return ["slot-1", "slot-2", "slot-3", "slot-4"];
  }
  if (variant === "q3-3v") {
    return ["slot-1", "slot-2", "slot-3"];
  }
  if (variant === "2h-1v") {
    return ["slot-1", "slot-2", "slot-3"];
  }
  if (variant === "3v-1h") {
    return ["slot-1", "slot-2", "slot-3", "slot-4"];
  }
  if (variant === "2v") {
    return ["slot-1", "slot-2"];
  }
  if (variant === "1h-full") {
    return ["slot-1"];
  }
  if (variant === "2h-4v") {
    return ["slot-1", "slot-2", "slot-3", "slot-4", "slot-5", "slot-6"];
  }
  return createQuarterSlots(4);
}
function buildBaseGroupLayouts(groupSpreads: number) {
  const safeValue = Math.max(0, Number(groupSpreads) || 0);
  const fullCount = Math.floor(safeValue);
  const fraction = safeValue - fullCount;
  const quarterCount = Math.round(fraction * 4);
  const layouts: Array<{
    key: string;
    title: string;
    slots: string[];
    variant: LayoutVariant;
  }> = [];
  if (quarterCount > 0) {
    layouts.push({
      key: "group-layout-1",
      title: "1-й групповой разворот",
      slots: createQuarterSlots(quarterCount),
      variant: "grid-4h",
    });
  }
  for (let i = 0; i < fullCount; i += 1) {
    layouts.push({
      key: `group-layout-${layouts.length + 1}`,
      title: `${layouts.length + 1}-й групповой разворот`,
      slots: createQuarterSlots(4),
      variant: "grid-4h",
    });
  }
  if (layouts.length === 0) {
    layouts.push({
      key: "group-layout-1",
      title: "1-й групповой разворот",
      slots: createQuarterSlots(1),
      variant: "grid-4h",
    });
  }
  return layouts;
}
function buildGroupLayouts(
  groupSpreads: number,
  extraVariants: LayoutVariant[],
  variantOverrides: Record<string, LayoutVariant> = {}
) {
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
    nextLayouts.push({
      key: `group-layout-${nextLayouts.length + 1}`,
      title: `${nextLayouts.length + 1}-й групповой разворот`,
      slots: createExtraVariantSlots(variant),
      variant,
    });
  }
  return nextLayouts;
}

function applyLayoutOrder<
  T extends { key: string; title: string }
>(layouts: T[], orderRows: OrderRow[]) {
  const layoutMap = new Map(layouts.map((layout) => [layout.key, layout]));
  const orderedKeys = [
    ...orderRows
      .sort((a, b) => String(a.slot_key || "").localeCompare(String(b.slot_key || "")))
      .map((row) => row.layout_key || "")
      .filter((key) => layoutMap.has(key)),
    ...layouts.map((layout) => layout.key).filter((key) => !orderRows.some((row) => row.layout_key === key)),
  ];
  return orderedKeys
    .map((key, index) => {
      const layout = layoutMap.get(key);
      if (!layout) return null;
      return {
        ...layout,
        title: `${index + 1}-й групповой разворот`,
      };
    })
    .filter((layout): layout is T => Boolean(layout));
}
async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {}
        },
      },
    }
  );
}
export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Нужен вход в аккаунт" }, { status: 401 });
    }
    const { data: project, error: projectError } = await supabase
      .from("projects")
      .select("id, user_id, project_number, school_name, class_name, group_spreads")
      .eq("slug", slug)
      .maybeSingle();
    if (projectError || !project) {
      return NextResponse.json({ error: "Проект не найден" }, { status: 404 });
    }
    const typedProject = project as ProjectRow;
    if (typedProject.user_id !== user.id) {
      return NextResponse.json({ error: "Нет доступа к выгрузке" }, { status: 403 });
    }
    const [
      { data: selections, error: selectionsError },
      { data: extraRows, error: extraRowsError },
      { data: variantRows, error: variantRowsError },
      { data: orderRows, error: orderRowsError },
    ] = await Promise.all([
      supabase
        .from("layout_selections")
        .select("layout_key, slot_key, photo_name")
        .eq("project_id", typedProject.id)
        .eq("scope_type", "group")
        .eq("scope_key", "main"),
      supabase
        .from("layout_selections")
        .select("photo_name")
        .eq("project_id", typedProject.id)
        .eq("scope_type", "group_extra")
        .eq("scope_key", "main"),
      supabase
        .from("layout_selections")
        .select("layout_key, photo_name")
        .eq("project_id", typedProject.id)
        .eq("scope_type", "group_variant")
        .eq("scope_key", "main"),
      supabase
        .from("layout_selections")
        .select("layout_key, slot_key")
        .eq("project_id", typedProject.id)
        .eq("scope_type", "group_order")
        .eq("scope_key", "main"),
    ]);
    if (selectionsError || extraRowsError || variantRowsError || orderRowsError) {
      return NextResponse.json(
        { error: "Не удалось собрать данные для выгрузки" },
        { status: 500 }
      );
    }
    const extraVariants = Array.isArray(extraRows)
      ? extraRows.map((row: { photo_name?: string | null }) =>
          normalizeLayoutVariant(row.photo_name)
        )
      : [];
    const variantOverrides: Record<string, LayoutVariant> = {};
    for (const row of Array.isArray(variantRows) ? variantRows : []) {
      const layoutKey = row.layout_key || "";
      if (!layoutKey) continue;
      variantOverrides[layoutKey] = normalizeLayoutVariant(row.photo_name);
    }
    const layouts = applyLayoutOrder(
      buildGroupLayouts(
        typedProject.group_spreads || 0,
        extraVariants,
        variantOverrides
      ),
      Array.isArray(orderRows) ? (orderRows as OrderRow[]) : []
    );
    const typedSelections = Array.isArray(selections) ? (selections as SelectionRow[]) : [];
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
    const buffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "buffer",
      compression: true,
    });
    const fileName = sanitizeFileName(
      `${padProjectNumber(typedProject.project_number)}. Школа ${typedProject.school_name}, класс ${typedProject.class_name} групповые фото.xlsx`
    );
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Ошибка group-export:", error);
    return NextResponse.json({ error: "Внутренняя ошибка выгрузки" }, { status: 500 });
  }
}
