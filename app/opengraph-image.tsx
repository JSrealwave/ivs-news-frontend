import { getLatestBrief } from "../lib/briefs";
import { briefOgImage, ogContentType, ogSize } from "../lib/brief-og";

export const alt = "IVS / Edge AI Research Brief";
export const size = ogSize;
export const contentType = ogContentType;
export const revalidate = 3600;
export const runtime = "nodejs";

export default async function Image() {
  const { brief } = await getLatestBrief();
  return briefOgImage(brief);
}
