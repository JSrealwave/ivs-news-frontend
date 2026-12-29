import type { Metadata } from "next";
import Link from "next/link";

import GlossaryClient from "../../components/GlossaryClient";
import JsonLd from "../../components/JsonLd";
import { PageContainer } from "../../components/PageContainer";
import { getGlossaryEntries } from "../../lib/glossary";
import { pageMetadata } from "../../lib/seo";
import {
  breadcrumbListJsonLd,
  glossaryDefinedTermSetJsonLd,
} from "../../lib/structured-data";

const PAGE_PATH = "/glossary";
const PAGE_TITLE = "IVS & Edge AI Glossary for Specifiers";
const PAGE_DESCRIPTION =
  "Plain-language definitions of intelligent video, ALPR, VMS, edge AI and policy terms used in IVSnews briefs, for integrators, specifiers, MSPs and security leads.";

export const metadata: Metadata = pageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
});

const TEXT_LINK_CLASS =
  "font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

export default function GlossaryPage() {
  const entries = getGlossaryEntries();

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <JsonLd
        data={breadcrumbListJsonLd([
          { name: "Home", path: "/" },
          { name: "Glossary", path: PAGE_PATH },
        ])}
      />
      <JsonLd data={glossaryDefinedTermSetJsonLd(entries)} />
      <PageContainer className="pb-16">
        <article className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {PAGE_TITLE}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-zinc-300">
            Plain-language definitions of intelligent video, ALPR, VMS, edge AI,
            and policy terms used in IVS News briefs, for integrators,
            specifiers, MSPs, and security leads.
          </p>
          <p className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-2">
            <Link href="/topics" className={TEXT_LINK_CLASS}>
              Browse topics
            </Link>
            <Link href="/directory" className={TEXT_LINK_CLASS}>
              Provider directory
            </Link>
          </p>

          <div className="mt-8">
            <GlossaryClient entries={entries} />
          </div>
        </article>
      </PageContainer>
    </div>
  );
}
