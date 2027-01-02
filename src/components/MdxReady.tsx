"use client";
import { useEffect } from "react";

/** The section in the address, such as "#zcash-fees". */
function findSection() {
  try {
    return document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
  } catch {
    return null; // Not a valid address, such as "#100%".
  }
}

/** Fires the client event that previously came from MdxRenderer. */
export default function MdxReady() {
  useEffect(() => {
    // The router looks for the section of a link before the article is here, and stays at the top.
    const section = findSection();
    if (section && section.getBoundingClientRect().top > window.innerHeight) {
      // Straight there: pictures that load during a slow scroll would push the section away.
      section.scrollIntoView({ behavior: "instant" });
    }

    window.dispatchEvent(new CustomEvent("zechub:mdx-ready"));
  }, []);
  return null;
}
