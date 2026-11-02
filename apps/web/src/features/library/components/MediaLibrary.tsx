"use client";

import { Suspense, use, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { getBrandsCached, useBrandsVersion } from "@/features/brands/api";
import { useBrand } from "@/features/brands/BrandContext";
import {
  listLibraryMedia,
  type LibraryMediaItem,
} from "@/features/library/api";
import {
  publicationMediaSchema,
  type PublicationMedia,
} from "@/features/publications/schemas";
import { Modal } from "@/shared/components/Modal";
import { LibraryIcon } from "@/shared/components/icons/DashboardIcons";
import { formatDateTime } from "@/lib/format";

const FILTERS: ReadonlyArray<{
  readonly label: string;
  readonly value: PublicationMedia | null;
}> = [
  { label: "Todos", value: null },
  { label: "Imágenes", value: "IMAGE" },
  { label: "Videos", value: "VIDEO" },
];

const SKELETONS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

/**
 * Biblioteca de medios generados por fal.ai.
 *
 * Solo lectura: lista las publicaciones con `modelMedia`, filtradas por la
 * marca activa. No permite subir, borrar ni reutilizar media; las acciones
 * disponibles son ver el detalle y copiar la URL pública.
 */
export function MediaLibrary() {
  return (
    <Suspense fallback={<LibraryPanel text="Cargando biblioteca…" />}>
      <BrandLibrary />
    </Suspense>
  );
}

function BrandLibrary() {
  useBrandsVersion();
  const { brands } = use(getBrandsCached());
  const { selectedId } = useBrand();
  const brand =
    brands.find((entry) => entry.id === selectedId) ?? brands[0] ?? null;

  if (brand === null) {
    return (
      <LibraryPanel>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Sin marcas todavía.{" "}
          <Link
            href="/dashboard/brands"
            className="font-medium text-[#2d79f3] hover:underline"
          >
            Crea una marca
          </Link>{" "}
          para ver su biblioteca de medios.
        </p>
      </LibraryPanel>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-6">
      <header className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-2xl bg-[#083A3D]/10 text-[#083A3D] dark:bg-[#2d374e] dark:text-white flex items-center justify-center shrink-0">
          <LibraryIcon className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-semibold text-[#083A3D] dark:text-white">
            Biblioteca
          </h1>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Imágenes y videos generados en el modo Agente · Marca: {brand.name}
          </p>
        </div>
      </header>

      <Suspense fallback={<LibraryPanel text="Cargando media…" />}>
        <LibraryBody brandId={brand.id} />
      </Suspense>
    </div>
  );
}

function LibraryBody({ brandId }: { brandId: string }) {
  const searchParams = useSearchParams();
  const parsedType = publicationMediaSchema.safeParse(searchParams.get("type"));
  const mediaType: PublicationMedia | null = parsedType.success
    ? parsedType.data
    : null;

  return (
    <div className="flex flex-col gap-5">
      <FilterBar activeType={mediaType} />
      <MediaGrid
        key={`${brandId}:${mediaType ?? "ALL"}`}
        brandId={brandId}
        mediaType={mediaType}
      />
    </div>
  );
}

/** Chips de tipo sincronizados con `?type=IMAGE|VIDEO` (sin parámetro = todos). */
function FilterBar({ activeType }: { activeType: PublicationMedia | null }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const select = (value: PublicationMedia | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null) {
      params.delete("type");
    } else {
      params.set("type", value);
    }
    const query = params.toString();
    router.replace(query === "" ? pathname : `${pathname}?${query}`, {
      scroll: false,
    });
  };

  return (
    <div
      role="group"
      aria-label="Filtrar biblioteca por tipo de media"
      className="flex flex-wrap gap-2"
    >
      {FILTERS.map(({ label, value }) => {
        const active = value === activeType;
        return (
          <button
            key={label}
            type="button"
            aria-pressed={active}
            onClick={() => select(value)}
            className={`text-xs font-medium rounded-full px-3.5 py-1.5 cursor-pointer transition-colors border ${
              active
                ? "bg-[#083A3D] text-white border-[#083A3D] dark:bg-[#2d374e] dark:border-slate-500"
                : "bg-white text-gray-600 border-gray-200 dark:bg-transparent dark:text-gray-400 dark:border-slate-600 hover:text-gray-900 dark:hover:text-white"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

function MediaGrid({
  brandId,
  mediaType,
}: {
  brandId: string;
  mediaType: PublicationMedia | null;
}) {
  const [items, setItems] = useState<LibraryMediaItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState("");
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState("");
  const [selected, setSelected] = useState<LibraryMediaItem | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let active = true;

    listLibraryMedia({ brandId, mediaType, page: 1 })
      .then((response) => {
        if (!active) return;
        setItems(response.items);
        setPage(response.page);
        setHasMore(response.hasMore);
        setStatus("ready");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(errorMessage(err));
        setStatus("error");
      });

    return () => {
      active = false;
    };
  }, [brandId, mediaType, reloadToken]);

  const loadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setMoreError("");

    try {
      const response = await listLibraryMedia({
        brandId,
        mediaType,
        page: page + 1,
      });
      setItems((current) => [...current, ...response.items]);
      setPage(response.page);
      setHasMore(response.hasMore);
    } catch (err: unknown) {
      setMoreError(errorMessage(err));
    } finally {
      setLoadingMore(false);
    }
  };

  if (status === "loading") {
    return <GridSkeleton />;
  }

  if (status === "error") {
    return (
      <LibraryPanel>
        <p className="text-sm font-medium text-red-500 mb-1">
          No se pudo cargar la biblioteca
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">{error}</p>
        <button
          type="button"
          onClick={() => {
            setStatus("loading");
            setError("");
            setItems([]);
            setPage(1);
            setHasMore(false);
            setReloadToken((value) => value + 1);
          }}
          className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-6 h-[42px] cursor-pointer hover:bg-[#252727] transition-colors duration-200"
        >
          Reintentar
        </button>
      </LibraryPanel>
    );
  }

  if (items.length === 0) {
    return <EmptyState mediaType={mediaType} />;
  }

  return (
    <div className="flex flex-col gap-5">
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {items.map((item) => (
          <li key={item.publicationId}>
            <MediaCard item={item} onOpen={() => setSelected(item)} />
          </li>
        ))}
      </ul>

      <div className="flex flex-col items-center gap-2 pb-2">
        {moreError !== "" && (
          <p role="alert" className="text-xs font-medium text-red-500 text-center">
            {moreError}
          </p>
        )}
        {hasMore && (
          <button
            type="button"
            onClick={() => void loadMore()}
            disabled={loadingMore}
            aria-busy={loadingMore}
            className="bg-white dark:bg-[#232a3e] border border-gray-200 dark:border-slate-600 text-[#083A3D] dark:text-white text-sm font-medium rounded-[10px] px-6 h-[42px] cursor-pointer hover:border-gray-400 dark:hover:border-slate-400 transition-colors disabled:opacity-50 disabled:cursor-default"
          >
            {loadingMore
              ? "Cargando…"
              : moreError !== ""
                ? "Reintentar"
                : "Cargar más"}
          </button>
        )}
      </div>

      {selected !== null && (
        <MediaModal item={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

function MediaCard({
  item,
  onOpen,
}: {
  item: LibraryMediaItem;
  onOpen: () => void;
}) {
  const label = mediaLabel(item.mediaType);
  const title = item.title ?? "Sin título";

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Abrir ${label.toLowerCase()}: ${title}`}
      className="group flex h-full w-full flex-col overflow-hidden rounded-[18px] border border-gray-100 dark:border-[#2d374e] bg-white dark:bg-[#232a3e] text-left shadow-xs cursor-pointer transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-300 dark:hover:border-slate-500 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2d79f3] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#151922]"
    >
      <span className="relative block aspect-[4/3] w-full overflow-hidden bg-gray-100 dark:bg-slate-800">
        <MediaThumbnail item={item} />
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-xs">
          {label}
        </span>
        {item.mediaType === "VIDEO" && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/55 text-white shadow-md backdrop-blur-xs">
              <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </span>
        )}
      </span>

      <span className="flex flex-1 flex-col gap-1 px-4 py-3.5">
        <span className="block truncate text-sm font-semibold text-[#083A3D] dark:text-white">
          {title}
        </span>
        <span className="block text-xs text-gray-500 dark:text-gray-400">
          {formatDateTime(item.createdAt)}
        </span>
      </span>
    </button>
  );
}

function MediaThumbnail({ item }: { item: LibraryMediaItem }) {
  const url = item.mediaUrl.trim();
  if (!isSafeMediaUrl(url)) {
    return <MediaUnavailable />;
  }

  if (item.mediaType === "VIDEO") {
    return (
      <video
        src={url}
        preload="metadata"
        muted
        playsInline
        aria-hidden="true"
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
      />
    );
  }

  return (
    <Image
      src={url}
      alt=""
      fill
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw"
      unoptimized
      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
    />
  );
}

function MediaModal({
  item,
  onClose,
}: {
  item: LibraryMediaItem;
  onClose: () => void;
}) {
  const label = mediaLabel(item.mediaType);

  return (
    <Modal open title={item.title ?? "Media generada"} onClose={onClose}>
      <div className="flex flex-col gap-4">
        <MediaFullPreview item={item} />

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-600 dark:bg-slate-800 dark:text-gray-300">
            {label}
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Creada {formatDateTime(item.createdAt)}
          </span>
        </div>

        <CopyUrlButton url={item.mediaUrl} />

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/publications/${item.publicationId}`}
            className="bg-white dark:bg-[#232a3e] border border-gray-200 dark:border-slate-600 text-[#083A3D] dark:text-white text-sm font-medium rounded-[10px] px-5 h-[42px] inline-flex items-center hover:border-gray-400 dark:hover:border-slate-400 transition-colors"
          >
            Ver publicación
          </Link>
        </div>
      </div>
    </Modal>
  );
}

function MediaFullPreview({ item }: { item: LibraryMediaItem }) {
  const url = item.mediaUrl.trim();
  const unavailable = !isSafeMediaUrl(url);

  return (
    <div className="flex min-h-48 max-h-[55vh] items-center justify-center overflow-hidden rounded-[18px] border border-gray-100 bg-gray-50 dark:border-[#2d374e] dark:bg-slate-800">
      {unavailable ? (
        <MediaUnavailable />
      ) : item.mediaType === "VIDEO" ? (
        <video
          src={url}
          controls
          preload="metadata"
          playsInline
          className="max-h-[55vh] w-full object-contain"
        />
      ) : (
        <span className="relative block h-[42vh] max-h-[55vh] min-h-48 w-full">
          <Image
            src={url}
            alt={item.title ?? "Media generada con IA"}
            fill
            sizes="(max-width: 640px) 100vw, 512px"
            unoptimized
            className="object-contain"
          />
        </span>
      )}
    </div>
  );
}

function CopyUrlButton({ url }: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    if (state !== "copied") return;
    const timer = window.setTimeout(() => setState("idle"), 2000);
    return () => window.clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    setState("idle");
    try {
      if (navigator.clipboard === undefined) {
        throw new Error("Clipboard no disponible");
      }
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => void copy()}
        className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[42px] cursor-pointer hover:bg-[#252727] transition-colors duration-200 self-start"
      >
        {state === "copied" ? "URL copiada" : "Copiar URL"}
      </button>
      {state === "error" && (
        <p role="alert" className="text-xs font-medium text-red-500">
          No se pudo copiar automáticamente. Copia la URL de abajo.
        </p>
      )}
      <p className="break-all rounded-lg bg-gray-50 px-2.5 py-2 text-[11px] leading-relaxed text-gray-500 dark:bg-slate-800 dark:text-gray-400">
        {url}
      </p>
    </div>
  );
}

function EmptyState({ mediaType }: { mediaType: PublicationMedia | null }) {
  const mediaName =
    mediaType === "IMAGE" ? "imágenes" : mediaType === "VIDEO" ? "videos" : "media";

  return (
    <div className="flex flex-col items-center gap-3 rounded-[22px] border border-gray-100 bg-white px-6 py-12 text-center shadow-xs dark:border-[#2d374e] dark:bg-[#232a3e]">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#083A3D]/10 text-[#083A3D] dark:bg-[#2d374e] dark:text-white">
        <LibraryIcon className="h-6 w-6" />
      </span>
      <h2 className="text-base font-semibold text-[#083A3D] dark:text-white">
        {mediaType === null
          ? "Aún no hay media generada"
          : `Sin ${mediaName} en esta marca`}
      </h2>
      <p className="max-w-xl text-sm text-gray-500 dark:text-gray-400">
        La media aparece aquí cuando creas una publicación con el modo{" "}
        <strong className="font-semibold text-gray-700 dark:text-gray-200">
          Agente
        </strong>
        . La biblioteca solo incluye archivos generados por fal.ai: no muestra
        URLs agregadas manualmente ni permite subir, borrar o reutilizar media.
      </p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
        <Link
          href="/dashboard/publications/new"
          className="bg-[#151717] text-white text-sm font-medium rounded-[10px] px-5 h-[42px] inline-flex items-center hover:bg-[#252727] transition-colors duration-200"
        >
          Crear con Agente
        </Link>
        {mediaType !== null && (
          <Link
            href="/dashboard/library"
            className="bg-white dark:bg-[#232a3e] border border-gray-200 dark:border-slate-600 text-[#083A3D] dark:text-white text-sm font-medium rounded-[10px] px-5 h-[42px] inline-flex items-center hover:border-gray-400 dark:hover:border-slate-400 transition-colors"
          >
            Ver todos
          </Link>
        )}
      </div>
    </div>
  );
}

function GridSkeleton() {
  return (
    <div
      role="status"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5"
    >
      <span className="sr-only">Cargando media…</span>
      {SKELETONS.map((key) => (
        <div
          key={key}
          className="overflow-hidden rounded-[18px] border border-gray-100 bg-white dark:border-[#2d374e] dark:bg-[#232a3e]"
        >
          <div className="aspect-[4/3] animate-pulse bg-gray-100 dark:bg-slate-800" />
          <div className="flex flex-col gap-2 px-4 py-3.5">
            <div className="h-3.5 w-2/3 animate-pulse rounded bg-gray-100 dark:bg-slate-800" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-gray-100 dark:bg-slate-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

function MediaUnavailable() {
  return (
    <span className="flex h-full min-h-40 w-full items-center justify-center px-4 text-center text-xs text-gray-500 dark:text-gray-400">
      Vista previa no disponible
    </span>
  );
}

function LibraryPanel({
  children,
  text,
}: {
  children?: ReactNode;
  text?: string;
}) {
  return (
    <div className="bg-white dark:bg-[#232a3e] border border-gray-100 dark:border-[#2d374e] rounded-[22px] p-8 shadow-xs text-center">
      {children ?? (
        <p className="text-sm text-gray-500 dark:text-gray-400">{text}</p>
      )}
    </div>
  );
}

function mediaLabel(type: PublicationMedia): string {
  return type === "VIDEO" ? "Video" : "Imagen";
}

function isSafeMediaUrl(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "No se pudo cargar la biblioteca. Inténtalo de nuevo.";
}
