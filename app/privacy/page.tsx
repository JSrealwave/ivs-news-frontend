import type { Metadata } from "next";
import Link from "next/link";

import { PageContainer } from "../../components/PageContainer";
import { pageMetadata } from "../../lib/seo";
import { CONTACT_EMAIL, SITE_NAME, SUBSCRIBE_PATH } from "../../lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Privacy",
  description:
    "How IVS News handles first-party analytics, directory listing emails, and newsletter signups. No selling of personal information and no advertising trackers.",
  path: "/privacy",
});

const linkClass =
  "text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:decoration-zinc-300";

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <PageContainer className="pb-16">
        <article className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Privacy
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-zinc-300">
            How {SITE_NAME} collects and uses information to run the site,
            understand readership, and review directory submissions.
          </p>
          <p className="mt-3 text-sm text-zinc-400">Last updated: December 31, 2026</p>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              Overview
            </h2>
            <p>
              {SITE_NAME} (ivsnews.com) is a free weekday brief and provider
              directory for intelligent video surveillance professionals. We
              collect a small amount of data to run the site, understand
              readership, and review directory submissions. We do not sell
              personal information, and the site does not load advertising
              trackers.
            </p>
          </section>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              Site analytics
            </h2>
            <p>
              {SITE_NAME}{" "}
              uses first-party analytics. A random session id is stored in the
              browser tab&apos;s session storage under the key{" "}
              <code className="text-zinc-100">ivs-session-id</code>. That id
              stays for the life of the tab and is cleared when the tab closes.
              If the browser blocks session storage, events use a shared
              placeholder id instead.
            </p>
            <p>
              The tracker records page views, approximate time on a page, and
              clicks on outbound links. Each event includes the page path and
              the referring URL when the browser provides one. Outbound clicks
              also include the destination URL and, when the link is tagged, an
              entity type and id (for example an article, brief, provider, or
              subscribe button). Events are sent to{" "}
              <code className="text-zinc-100">/api/events</code> and stored in
              the Supabase table <code className="text-zinc-100">page_events</code>.
            </p>
            <p>
              Requests from common bot user agents, and from browsers that
              report automated control, are skipped. The internal analytics
              dashboard and API routes are not tracked. The{" "}
              <code className="text-zinc-100">page_events</code> table does not
              store IP addresses or user-agent strings.
            </p>
          </section>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              Directory listing suggestions and claims
            </h2>
            <p>
              The form at{" "}
              <Link href="/directory/suggest" className={linkClass}>
                /directory/suggest
              </Link>{" "}
              collects company and listing details (request type, company name,
              website, optional categories, description, and source link) plus
              submitter contact details (name, work email, optional role, and
              relationship to the company). The editor uses that information to
              verify and review the listing.
            </p>
            <p>
              Submitting the form prepares a message in the browser and opens
              your email app with a <code className="text-zinc-100">mailto:</code>{" "}
              draft to {CONTACT_EMAIL}. You send that email yourself. The form
              does not write to a database, and the site does not store the
              form. Emailed details are used only to review, verify, and follow
              up on listings.
            </p>
          </section>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              Newsletter
            </h2>
            <p>
              Signup happens at{" "}
              <Link href={SUBSCRIBE_PATH} className={linkClass}>
                ivsnews.com/subscribe
              </Link>
              . The newsletter is sent with{" "}
              <a href="https://buttondown.com" className={linkClass}>
                Buttondown
              </a>{" "}
              (buttondown.com). Email addresses are used only to deliver the
              brief. You can unsubscribe at any time from any issue.
            </p>
          </section>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              Hosting, infrastructure, and external links
            </h2>
            <p>
              The site is hosted on Vercel, which keeps standard request logs
              for security and reliability. Site content and first-party{" "}
              <code className="text-zinc-100">page_events</code> analytics are
              stored in Supabase. Pages also link to third-party sites whose
              privacy practices we do not control.
            </p>
          </section>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              Contact and data requests
            </h2>
            <p>
              For privacy questions, or to ask us to correct or delete a listing
              submission or an email you sent us, write to{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className={linkClass}>
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </section>
        </article>
      </PageContainer>
    </div>
  );
}
