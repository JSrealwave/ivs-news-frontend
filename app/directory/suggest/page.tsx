import type { Metadata } from "next";
import Link from "next/link";

import { PageContainer } from "../../../components/PageContainer";
import SuggestListingForm from "../../../components/SuggestListingForm";
import { pageMetadata } from "../../../lib/seo";
import { CONTACT_EMAIL } from "../../../lib/site";

export const metadata: Metadata = pageMetadata({
  title: "Suggest or claim a listing",
  description:
    "Suggest a provider or claim and correct a directory listing. Listings are free and editorial. IVS News does not sell featured or paid placement.",
  path: "/directory/suggest",
});

export default function SuggestListingPage() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <PageContainer className="pb-16">
        <article className="max-w-3xl">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Suggest or claim a listing
          </h1>
          <p className="mt-4 text-lg leading-relaxed text-zinc-300">
            Suggest a provider that is missing from the directory, or claim a
            listing and send a correction. Submissions are reviewed by the
            editor. Descriptions may be edited for neutrality, and not every
            suggestion is listed.
          </p>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              How listings work
            </h2>
            <p>
              Directory listings are free and editorial. IVS News does not sell
              featured or paid placement.
            </p>
          </section>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              What we list
            </h2>
            <p>
              A company that builds or sells video analytics, VMS, LPR/OCR,
              facial recognition, edge AI hardware, 3D/LiDAR sensing, or AI
              video intelligence for security use, with a working public website
              and a primary source for its claims.
            </p>
          </section>

          <section className="mt-10 space-y-4 text-base leading-relaxed text-zinc-300">
            <h2 className="text-xl font-semibold tracking-tight text-white">
              Send a suggestion
            </h2>
            <p>
              Required fields are marked. Submitting opens your email app with
              a message to{" "}
              <a
                href={`mailto:${CONTACT_EMAIL}`}
                className="text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
              >
                {CONTACT_EMAIL}
              </a>
              . This page does not store the form.
            </p>
            <p>
              Contact details sent via email are used only to verify and review
              the submission. See the{" "}
              <Link
                href="/privacy"
                className="text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
              >
                Privacy Policy
              </Link>
              .
            </p>
            <SuggestListingForm />
          </section>
        </article>
      </PageContainer>
    </div>
  );
}
