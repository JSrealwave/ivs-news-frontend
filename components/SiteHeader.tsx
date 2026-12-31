"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { SiteContainer } from "./PageContainer";
import SiteLogo from "./SiteLogo";
import { SUBSCRIBE_PATH } from "../lib/site";

const navLinks = [
  { href: "/news", label: "News" },
  {
    href: "/briefs",
    label: "Briefs",
    icon: {
      src: "/logo/brief-white.png",
      width: 11,
      height: 16,
    },
  },
  { href: "/topics", label: "Topics" },
  { href: "/directory", label: "Directory" },
];

export default function SiteHeader() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-zinc-800 bg-zinc-950/90 backdrop-blur-sm">
      <SiteContainer className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between sm:py-4">
        <div className="flex items-center justify-between gap-3 sm:contents">
          <SiteLogo />
          <Link
            href={SUBSCRIBE_PATH}
            data-ivs-entity="subscribe"
            className="shrink-0 rounded-full bg-white px-3 py-2 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 sm:hidden"
          >
            Subscribe
          </Link>
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <nav
            aria-label="Main navigation"
            className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto sm:flex-none sm:gap-2"
          >
            {navLinks.map((link) => {
              const isActive = pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 sm:px-4",
                    isActive
                      ? "bg-white text-black"
                      : "text-zinc-300 hover:bg-zinc-800 hover:text-white",
                  ].join(" ")}
                >
                  {"icon" in link && link.icon ? (
                    <Image
                      src={link.icon.src}
                      alt=""
                      width={link.icon.width}
                      height={link.icon.height}
                      className={[
                        "h-4 w-auto",
                        isActive ? "brightness-0" : "",
                      ].join(" ")}
                    />
                  ) : null}
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <Link
            href={SUBSCRIBE_PATH}
            data-ivs-entity="subscribe"
            className="hidden shrink-0 rounded-full bg-white px-3 py-2 text-sm font-medium text-zinc-950 transition hover:bg-zinc-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400 sm:inline-flex sm:px-4"
          >
            Subscribe
          </Link>
        </div>
      </SiteContainer>
    </header>
  );
}
