import Link from "next/link";

import { PageContainer } from "../components/PageContainer";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <PageContainer className="pb-16">
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Page not found
        </h1>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-zinc-400">
          That address is not on IVS News.
        </p>
        <p className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link
            href="/topics"
            className="font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
          >
            Topics
          </Link>
          <Link
            href="/briefs"
            className="font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white hover:decoration-zinc-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400"
          >
            Briefs
          </Link>
        </p>
      </PageContainer>
    </div>
  );
}
