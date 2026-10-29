import type { NextRequest } from "next/server";

/**
 * Proxy same-origin `/api/*` → Render.
 *
 * Se usa un route handler explícito en lugar de un rewrite para controlar
 * `Set-Cookie`: las cookies de sesión (SameSite=Lax) deben quedar en el host
 * del Worker, no en `onrender.com`. El navegador nunca llama a Render directo.
 */
const REQUEST_HEADERS_TO_DROP = [
  "host",
  "connection",
  "content-length",
  "accept-encoding",
  "transfer-encoding",
  "upgrade",
] as const;

const RESPONSE_HEADERS_TO_DROP = [
  "connection",
  "content-encoding",
  "content-length",
  "transfer-encoding",
] as const;

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<Response> {
  return proxy(request);
}

export async function HEAD(request: NextRequest): Promise<Response> {
  return proxy(request);
}

export async function POST(request: NextRequest): Promise<Response> {
  return proxy(request);
}

export async function PUT(request: NextRequest): Promise<Response> {
  return proxy(request);
}

export async function PATCH(request: NextRequest): Promise<Response> {
  return proxy(request);
}

export async function DELETE(request: NextRequest): Promise<Response> {
  return proxy(request);
}

export async function OPTIONS(request: NextRequest): Promise<Response> {
  return proxy(request);
}

async function proxy(request: NextRequest): Promise<Response> {
  const origin = (process.env.API_ORIGIN ?? "http://localhost:3001").replace(
    /\/+$/,
    "",
  );
  const target = `${origin}${request.nextUrl.pathname}${request.nextUrl.search}`;

  const headers = new Headers(request.headers);
  for (const name of REQUEST_HEADERS_TO_DROP) {
    headers.delete(name);
  }
  headers.set("x-forwarded-host", request.nextUrl.host);
  headers.set("x-forwarded-proto", request.nextUrl.protocol.replace(":", ""));

  const method = request.method.toUpperCase();
  const hasBody = method !== "GET" && method !== "HEAD";

  try {
    const upstream = await fetch(target, {
      method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      redirect: "manual",
    });

    const responseHeaders = new Headers(upstream.headers);
    for (const name of RESPONSE_HEADERS_TO_DROP) {
      responseHeaders.delete(name);
    }

    // `Headers` puede combinar varios Set-Cookie; se reinyectan por separado
    // para que access y refresh lleguen como cookies independientes.
    const setCookies = readSetCookies(upstream.headers);
    if (setCookies.length > 0) {
      responseHeaders.delete("set-cookie");
      for (const cookie of setCookies) {
        responseHeaders.append("set-cookie", cookie);
      }
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  } catch (error: unknown) {
    console.error("[api-proxy] No se pudo contactar al API", error);
    return Response.json(
      {
        statusCode: 502,
        message:
          "No se pudo contactar al API. Inténtalo de nuevo en unos segundos.",
      },
      { status: 502 },
    );
  }
}

function readSetCookies(headers: Headers): string[] {
  const withGetSetCookie = headers as Headers & {
    getSetCookie?: () => string[];
  };
  if (typeof withGetSetCookie.getSetCookie === "function") {
    return withGetSetCookie.getSetCookie();
  }
  const combined = headers.get("set-cookie");
  return combined === null ? [] : [combined];
}
