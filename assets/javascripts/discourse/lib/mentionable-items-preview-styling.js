import { lookupCache } from "pretty-text/oneboxer-cache";
import domFromString from "discourse/lib/dom-from-string";
import Site from "discourse/models/site";
import { decorateMentionableLabel } from "./mentionable-label.js";

function standalone(span) {
  if (
    span.parentElement?.tagName !== "P" ||
    span.closest("blockquote, li, td, th")
  ) {
    return false;
  }
  return ["previousSibling", "nextSibling"].every((direction) => {
    let node = span[direction];
    while (node?.nodeType === Node.TEXT_NODE && !node.textContent.trim()) {
      node = node[direction];
    }
    return !node || node.nodeName === "BR";
  });
}

export function linkSeenMentionableItems(element, siteSettings) {
  const items = Site.current().mentionable_items || [];
  const coreOneboxes = element.querySelectorAll(
    "aside.onebox, a.onebox, a.loading-onebox, a.inline-onebox, a.inline-onebox-loading"
  ).length;
  const mentionUrls = new Set();
  for (const span of element.querySelectorAll("span.mentionable-item")) {
    const item = items.find(
      (candidate) => candidate.slug === span.textContent.slice(1)
    );
    if (!item || !/^https?:\/\//i.test(item.url)) {
      continue;
    }
    const anchor = document.createElement("a");
    anchor.href = item.url;
    const isStandalone = standalone(span);
    anchor.target = "_blank";
    anchor.rel = "nofollow ugc noopener";
    const label = document.createElement("span");
    label.textContent = item.name;
    if (!isStandalone) {
      anchor.className = "mentionable-item";
      anchor.dataset.mentionableSlug = item.slug;
      decorateMentionableLabel(label, item);
    }
    anchor.append(label);
    span.replaceWith(anchor);

    // Markdown has already allocated slots to ordinary links. The composer
    // loader only counts pending links, so reserve cached and new URLs here.
    if (
      isStandalone &&
      (mentionUrls.has(item.url) ||
        coreOneboxes + mentionUrls.size < siteSettings.max_oneboxes_per_post)
    ) {
      mentionUrls.add(item.url);
      const cached = lookupCache(item.url);
      if (cached) {
        anchor.replaceWith(...domFromString(cached));
      } else {
        anchor.className = "onebox";
      }
    }
  }
}
