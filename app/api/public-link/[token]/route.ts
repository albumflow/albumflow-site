import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LinkRow = {
  token: string;
  project_id: string | null;
  project_code: string | null;
  child_id: string;
  is_active: boolean;
  pin_enabled: boolean | null;
  pin_hash: string | null;
  pin_hint: string | null;
};

type ProjectRow = {
  id: string;
  slug: string;
  title: string;
  personal_photos_link: string;
};

function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function getVerifiedCookieName(token: string) {
  return `albumflow_pin_${token}`;
}

function getVerifiedCookieValue(token: string, pinHash: string) {
  return sha256(`${token}::${pinHash}::verified`);
}

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const serviceRoleKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SERVICE_ROLE ||
    "";

  if (!url || !serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is missing");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function findLink(token: string) {
  const supabaseAdmin = getSupabaseAdmin();

  const { data, error } = await supabaseAdmin
    .from("public_links")
    .select("token, project_id, project_code, child_id, is_active, pin_enabled, pin_hash, pin_hint")
    .eq("token", token)
    .eq("is_active", true)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as LinkRow;
}

async function findProject(projectKey: string) {
  const supabaseAdmin = getSupabaseAdmin();

  const { data, error } = await supabaseAdmin
    .from("projects")
    .select("id, slug, title, personal_photos_link")
    .or(`id.eq."${projectKey}",slug.eq."${projectKey}"`)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return data as ProjectRow;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;

    if (!token) {
      return NextResponse.json(
        { error: "Ссылка недействительна" },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const link = await findLink(token);

    if (!link) {
      return NextResponse.json(
        { error: "Ссылка недействительна или просрочена" },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (link.pin_enabled && link.pin_hash) {
      const cookieStore = await cookies();
      const verifiedCookie =
        cookieStore.get(getVerifiedCookieName(token))?.value || "";
      const expectedCookie = getVerifiedCookieValue(token, link.pin_hash);

      if (verifiedCookie !== expectedCookie) {
        return NextResponse.json(
          {
            requires_pin: true,
            pin_hint: link.pin_hint || "",
          },
          { status: 200, headers: { "Cache-Control": "no-store" } }
        );
      }
    }

    const projectKey = link.project_id || link.project_code || "";

    if (!projectKey) {
      return NextResponse.json(
        { error: "Проект не привязан к ссылке" },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const project = await findProject(projectKey);

    if (!project) {
      return NextResponse.json(
        { error: "Проект не найден" },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        requires_pin: false,
        link: {
          token: link.token,
          child_id: link.child_id,
        },
        project,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Ошибка GET /api/public-link/[token]:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка проверки ссылки" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await request.json().catch(() => ({}));
    const pin = typeof body?.pin === "string" ? body.pin.trim() : "";

    if (!token) {
      return NextResponse.json(
        { error: "Ссылка недействительна" },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!pin) {
      return NextResponse.json(
        { error: "Введите PIN-код" },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const link = await findLink(token);

    if (!link) {
      return NextResponse.json(
        { error: "Ссылка недействительна или просрочена" },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    if (!link.pin_enabled || !link.pin_hash) {
      return NextResponse.json(
        { ok: true, requires_pin: false },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    const incomingHash = sha256(`${token}::${pin}`);

    if (incomingHash !== link.pin_hash) {
      return NextResponse.json(
        { error: "Неверный PIN-код" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const response = NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );

    response.cookies.set({
      name: getVerifiedCookieName(token),
      value: getVerifiedCookieValue(token, link.pin_hash),
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error) {
    console.error("Ошибка POST /api/public-link/[token]:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка проверки PIN-кода" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}