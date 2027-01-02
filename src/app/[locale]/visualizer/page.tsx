import { VisualizerHub } from "@/components/visualizer/VisualizerHub";
import {
  buildVisualizerMetadata,
  type VisualizerMetadataDictionary,
  type VisualizerSearchParams,
} from "@/components/visualizer/visualizerMetadata";
import type { Metadata } from "next";
import { getDictionary } from "@/lib/getDictionary";

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams?: Promise<VisualizerSearchParams>;
}): Promise<Metadata> {
  const { locale } = await params;
  const [dict, query] = await Promise.all([
    getDictionary(locale).catch(() => ({})) as Promise<VisualizerMetadataDictionary>,
    searchParams ?? Promise.resolve({}),
  ]);

  return buildVisualizerMetadata({
    dictionary: dict,
    locale,
    searchParams: query,
  });
}

export default function VisualizerPage() {
  return (
    <div className="min-h-screen w-full">
      {/* No <Suspense> around the hub: on a slow connection the menu starts
          before the code of the lessons is here, and the first change of theme
          or language then replaces the finished page with the fallback. The
          page isn't prerendered (the layout reads the request's headers), so
          useSearchParams doesn't need one. */}
      <VisualizerHub />
    </div>
  );
}
