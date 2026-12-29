import type { Metadata } from "next";
import Link from "next/link";

import AlprTrackerClient from "../../../components/AlprTrackerClient";
import JsonLd from "../../../components/JsonLd";
import { PageContainer } from "../../../components/PageContainer";
import {
  alprTrackerLastVerified,
  formatAlprTrackerDate,
  getAlprTrackerEntries,
} from "../../../lib/alpr-tracker";
import { pageMetadata } from "../../../lib/seo";
import { CONTACT_EMAIL } from "../../../lib/site";
import { breadcrumbListJsonLd } from "../../../lib/structured-data";

const PAGE_PATH = "/policy/alpr";
const PAGE_TITLE = "State ALPR Legislation Tracker";
const PAGE_DESCRIPTION =
  "State-level automated license plate reader laws, bills, and policy actions, each linked to a primary source, for integrators, specifiers, MSPs, and public-sector security leads.";

export const metadata: Metadata = pageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
});

const TEXT_LINK_CLASS =
  "font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

export default function AlprTrackerPage() {
  const entries = getAlprTrackerEntries();
  const lastUpdated = formatAlprTrackerDate(alprTrackerLastVerified(entries));

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <JsonLd
        data={breadcrumbListJsonLd([
          { name: "Home", path: "/" },
          { name: "Topics", path: "/topics" },
          { name: "Policy", path: "/topics/policy" },
          { name: PAGE_TITLE, path: PAGE_PATH },
        ])}
      />
      <PageContainer className="pb-16">
        <article className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {PAGE_TITLE}
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-zinc-300">
            State-level{" "}
            <Link href="/glossary#alpr" className={TEXT_LINK_CLASS}>
              ALPR
            </Link>{" "}
            laws, bills, and policy actions in one place, including rules on
            data{" "}
            <Link href="/glossary#alpr-data-retention" className={TEXT_LINK_CLASS}>
              retention
            </Link>
            . Each entry links to its primary source, for integrators,
            specifiers, MSPs, and public-sector security leads.
          </p>
          <p className="mt-3 text-sm text-zinc-400">
            Last updated {lastUpdated}
          </p>
          <p className="mt-4 flex flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-2">
            <Link href="/topics/policy" className={TEXT_LINK_CLASS}>
              Daily Policy signals
            </Link>
            <a href={`mailto:${CONTACT_EMAIL}`} className={TEXT_LINK_CLASS}>
              Know of a bill we&apos;re missing? Tell us.
            </a>
          </p>

          <div className="mt-8">
            <AlprTrackerClient entries={entries} />
          </div>

          <p className="mt-10 text-sm leading-relaxed text-zinc-500">
            Informational summary, not legal advice. Check the linked primary
            source for current bill text and status.
          </p>
        </article>
      </PageContainer>
    </div>
  );
}
