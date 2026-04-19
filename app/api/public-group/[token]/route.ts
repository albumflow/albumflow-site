import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type ProjectRow = {
  id: string;
  slug: string;
  group_public_token: string | null;
  group_public_pin: string | null;
};

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || "";

  if (!url || !serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL is missing");
  }

  return createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function getCookieName(token: string) {
  return `albumflow_group_access_${token}`;
}

async function findProjectByGroupToken(token: string) {
  const supabase = getSupabaseAdmin();

  const { data, error } = await supabase
    .from("projects")
    .select("id, slug, group_public_token, group_public_pin")
    .eq("group_public_token", token)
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

    const project = await findProjectByGroupToken(token);

    if (!project) {
      return NextResponse.json(
        { error: "Ссылка недействительна" },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    const cookieStore = await cookies();
    const accessCookie = cookieStore.get(getCookieName(token))?.value || "";

    if (accessCookie === "ok") {
      return NextResponse.json(
        {
          ok: true,
          requires_pin: false,
          project: { slug: project.slug },
        },
        { status: 200, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        requires_pin: true,
        pin_hint: "",
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Ошибка GET /api/public-group/[token]:", error);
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
        { error: "Введи PIN-код" },
        { status: 400, headers: { "Cache-Control": "no-store" } }
      );
    }

    const project = await findProjectByGroupToken(token);

    if (!project) {
      return NextResponse.json(
        { error: "Ссылка недействительна" },
        { status: 404, headers: { "Cache-Control": "no-store" } }
      );
    }

    if ((project.group_public_pin || "") !== pin) {
      return NextResponse.json(
        { error: "Неверный PIN-код" },
        { status: 401, headers: { "Cache-Control": "no-store" } }
      );
    }

    const response = NextResponse.json(
      {
        ok: true,
        project: { slug: project.slug },
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );

    response.cookies.set({
      name: getCookieName(token),
      value: "ok",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    return response;
  } catch (error) {
    console.error("Ошибка POST /api/public-group/[token]:", error);
    return NextResponse.json(
      { error: "Внутренняя ошибка проверки PIN-кода" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}