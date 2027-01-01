import { DIRECTORY_CATEGORIES } from "./directory";

/**
 * Blocking inline script for /directory deep links.
 * Mirrors parseDirectoryCategoryParam / normalizeDirectoryCategory so the
 * first paint can hide the unfiltered static list before React hydrates.
 * Keep the alias rules in sync with lib/directory.ts.
 */
export const DIRECTORY_FILTER_BOOT_SCRIPT = `(function(){
  try {
    if (window.location.pathname !== "/directory") return;
    var categories = ${JSON.stringify(DIRECTORY_CATEGORIES)};
    var params = new URLSearchParams(window.location.search);
    var rawCategory = params.get("category");
    var rawQuery = params.get("q");
    var query = rawQuery == null ? "" : String(rawQuery);
    var trimmedQuery = query.trim();

    function normalize(raw) {
      var value = String(raw).trim();
      if (!value) return null;
      if (/^ai video intelligence$/i.test(value)) return "AI Video Intelligence";
      if (/vms|video management/i.test(value)) return "VMS";
      if (/facial/i.test(value)) return "Facial Recognition";
      if (/lpr|ocr/i.test(value)) return "LPR/OCR";
      if (/edge ai/i.test(value)) return "Edge AI Hardware";
      if (/\\blidar\\b|3d sensing|lidar\\s*\\/\\s*3d/i.test(value)) return "3D / LiDAR Sensing";
      if (/object recognition|video analytics|behavior analytics|anomaly detection/i.test(value)) {
        return "Object Recognition";
      }
      return value;
    }

    function parseCategory(raw) {
      if (raw == null) return "All";
      var value = String(raw).trim();
      if (!value) return "All";
      if (categories.indexOf(value) !== -1) return value;
      var lower = value.toLowerCase();
      for (var i = 0; i < categories.length; i++) {
        if (categories[i].toLowerCase() === lower) return categories[i];
      }
      var normalized = normalize(value);
      if (normalized && categories.indexOf(normalized) !== -1 && normalized !== "All") {
        return normalized;
      }
      return "All";
    }

    var category = parseCategory(rawCategory);
    if (category === "All" && !trimmedQuery) return;

    var root = document.documentElement;
    root.dataset.dirFiltering = "1";
    root.dataset.dirCategory = category;
    if (trimmedQuery) {
      root.dataset.dirQ = "1";
      root.style.setProperty("--dir-q", JSON.stringify(query));
    }
  } catch (e) {}
})();`

export const DIRECTORY_FILTER_NOSCRIPT_CSS = `
@layer base {
  [id^="S:"][hidden]{display:block!important;visibility:visible!important;order:1}
  body>header{order:0}
  body>footer{order:2}
  template[id^="B:"]+*{display:none!important}
  html[data-dir-filtering="1"] [data-directory-results]{display:block!important}
  html[data-dir-filtering="1"] [data-directory-results-pending]{display:none!important}
  html[data-dir-filtering="1"] [data-directory-search-prefill]{display:none!important}
  html[data-dir-filtering="1"][data-dir-q] #directory-search{color:inherit!important}
  html[data-dir-filtering="1"][data-dir-q] #directory-search::placeholder{color:inherit!important}
}
`.trim();
