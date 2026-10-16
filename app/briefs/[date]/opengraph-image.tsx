import { getBriefByDate } from "../../../lib/briefs";
import { briefOgImage, ogContentType, ogSize } from "../../../lib/brief-og";

export const alt = "IVS / Edge AI Research Brief";
export const size = ogSize;
export const contentType = ogContentType;
export const revalidate = 3600;
export const runtime = "nodejs";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

type ImageProps = {
  params: Promise<{ date: string }>;
};

export default async function Image({ params }: ImageProps) {
  const { date } = await params;
  if (!DATE_RE.test(date)) return briefOgImage(null);

  const { brief } = await getBriefByDate(date);
  return briefOgImage(brief);
}
