import type { Metadata } from "next";

import NewsPageClient from "../../components/NewsPageClient";
import {
  ARTICLE_FEED_LIMIT,
  ARTICLE_SELECT_FIELDS,
  HIDDEN_ARTICLE_SOURCE,
  newsFeedCutoffDate,
  newsFeedCutoffIso,
  type Article,
} from "../../lib/articles";
import { buildNewsExploreItems } from "../../lib/news-explore";
import { parseNewsHorizonParam } from "../../lib/news-horizons";
import { parseNewsTopicParam } from "../../lib/news-topics";
import { getPublishedBriefs } from "../../lib/briefs";
import { pageMetadata } from "../../lib/seo";
import { getSupabaseServerClient } from "../../lib/supabase/server";

export const metadata: Metadata = pageMetadata({
  title: "News",
  description: "Explore IVS coverage by topic. Last 60 days.",
  path: "/news",
});

export const revalidate = 60;

async function getVisibleArticles(): Promise<Article[]> {
  const supabaseServer = getSupabaseServerClient();
  if (!supabaseServer) return [];

  const { data, error } = await supabaseServer
    .from("ivs_articles")
    .select(ARTICLE_SELECT_FIELDS)
    .not("published_at", "is", null)
    .or("is_hidden.eq.false,is_hidden.is.null")
    .neq("source", HIDDEN_ARTICLE_SOURCE)
    .gte("published_at", newsFeedCutoffIso())
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(ARTICLE_FEED_LIMIT);

  if (error) return [];
  return (data ?? []) as Article[];
}

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string | string[]; horizon?: string | string[] }>;
}) {
  const [articles, published, params] = await Promise.all([
    getVisibleArticles(),
    getPublishedBriefs({ sinceDate: newsFeedCutoffDate() }),
    searchParams,
  ]);

  const topicParam = Array.isArray(params.topic) ? params.topic[0] : params.topic;
  const horizonParam = Array.isArray(params.horizon)
    ? params.horizon[0]
    : params.horizon;
  const items = buildNewsExploreItems(published.briefs, articles);

  return (
    <NewsPageClient
      items={items}
      topic={parseNewsTopicParam(topicParam)}
      horizon={parseNewsHorizonParam(horizonParam)}
    />
  );
}
