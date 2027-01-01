import type { Metadata } from "next";

import DirectoryPageClient from "../../components/DirectoryPageClient";
import JsonLd from "../../components/JsonLd";
import directoryFallback from "../../data/directory-providers.json";
import {
  normalizeDirectoryCategories,
  type DirectoryData,
  type DirectoryProvider,
} from "../../lib/directory";
import { preferLocalProviderLogoUrl } from "../../lib/local-provider-logos";
import { getDirectoryProviders } from "../../lib/providers";
import { pageMetadata } from "../../lib/seo";
import { directoryItemListJsonLd } from "../../lib/structured-data";

function enrichProviderLogo(provider: DirectoryProvider): DirectoryProvider {
  return {
    ...provider,
    categories: normalizeDirectoryCategories(provider.categories),
    logoUrl: preferLocalProviderLogoUrl(
      provider.logoUrl,
      provider.name,
      provider.website,
    ),
  };
}

export const metadata: Metadata = pageMetadata({
  title: "Directory",
  description:
    "Browse video analytics, VMS, facial recognition, LPR, edge AI, 3D / LiDAR, and AI video intelligence providers in the intelligent video surveillance ecosystem.",
  path: "/directory",
});

export const revalidate = 3600;

const fallbackData = directoryFallback as DirectoryData;

export default async function DirectoryPage() {
  const result = await getDirectoryProviders();

  const useStatic =
    result.source === "static" || result.providers.length === 0;

  const providers = (useStatic ? fallbackData.providers : result.providers).map(
    enrichProviderLogo,
  );
  const updatedAt = useStatic ? fallbackData.updatedAt : result.updatedAt;
  const loadError =
    useStatic && result.loadError
      ? `Showing cached directory (${providers.length} providers). ${result.loadError}`
      : null;

  return (
    <>
      {providers.length > 0 ? (
        <JsonLd data={directoryItemListJsonLd(providers)} />
      ) : null}
      <DirectoryPageClient
        providers={providers}
        updatedAt={updatedAt}
        loadError={loadError}
        dataSource={useStatic ? "static" : "supabase"}
      />
    </>
  );
}
