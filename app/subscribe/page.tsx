import type { Metadata } from "next";
import Link from "next/link";

import JsonLd from "../../components/JsonLd";
import { PageContainer } from "../../components/PageContainer";
import { pageMetadata } from "../../lib/seo";
import { breadcrumbListJsonLd } from "../../lib/structured-data";

const PAGE_PATH = "/subscribe";
const PAGE_TITLE = "Subscribe to the IVS brief";
const PAGE_DESCRIPTION =
  "A free weekday email on intelligent video, ALPR, VMS, edge AI and policy for integrators, specifiers, MSPs and security leads.";

const BUTTONDOWN_EMBED_ACTION =
  "https://buttondown.com/api/emails/embed-subscribe/IVSnews.com";

export const metadata: Metadata = pageMetadata({
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  path: PAGE_PATH,
});

const TEXT_LINK_CLASS =
  "font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

export default function SubscribePage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <JsonLd
        data={breadcrumbListJsonLd([
          { name: "Home", path: "/" },
          { name: "Subscribe", path: PAGE_PATH },
        ])}
      />
      <PageContainer className="pb-16">
        <article className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Get the IVS brief every weekday
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-zinc-300">
            A free email for integrators, specifiers, MSPs and security leads on
            what&apos;s changing in intelligent video, why it matters, and where
            to read the source.
          </p>

          <form
            action={BUTTONDOWN_EMBED_ACTION}
            method="post"
            className="mt-8 max-w-xl"
          >
            <label
              htmlFor="email"
              className="block text-sm font-medium text-zinc-200"
            >
              Email address
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-stretch">
              <input
                id="email"
                type="email"
                name="email"
                required
                placeholder="you@example.com"
                autoComplete="email"
                className="min-w-0 flex-1 rounded-full border border-zinc-700 bg-zinc-900 px-4 py-2 text-base text-white placeholder:text-zinc-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
              />
              <input type="hidden" name="embed" value="1" />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center rounded-full bg-white px-4 py-2 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
              >
                Subscribe free
              </button>
            </div>
          </form>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400">
            We&apos;ll use your email address only to send you the brief. You
            can unsubscribe at any time. Read our{" "}
            <Link href="/privacy" className={TEXT_LINK_CLASS}>
              Privacy policy
            </Link>
            .
          </p>

          <p className="mt-8 max-w-xl text-sm leading-relaxed text-zinc-400">
            After you subscribe, check your inbox for a confirmation email from
            IVSnews and click the link to start your subscription. If you
            don&apos;t see it, check your spam folder.
          </p>
          <p className="mt-4">
            <Link href="/briefs" className={TEXT_LINK_CLASS}>
              Read recent briefs
            </Link>
          </p>
        </article>
      </PageContainer>
    </div>
  );
}
