import {
  DIRECTORY_FILTER_BOOT_SCRIPT,
  DIRECTORY_FILTER_NOSCRIPT_CSS,
} from "../../lib/directory-filter-boot";

export default function DirectoryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      {/* Outside the streamed page segment so the flag is set before paint, and no-JS CSS can reveal #S:0. */}
      <script
        dangerouslySetInnerHTML={{ __html: DIRECTORY_FILTER_BOOT_SCRIPT }}
      />
      <noscript>
        <style
          dangerouslySetInnerHTML={{ __html: DIRECTORY_FILTER_NOSCRIPT_CSS }}
        />
      </noscript>
      {children}
    </>
  );
}
