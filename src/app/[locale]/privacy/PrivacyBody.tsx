"use client";

type PrivacyDict = Record<string, any>;

import { useLanguage } from "@/context/LanguageContext";

function pick(d: PrivacyDict, path: string, fallback: string): string {
  let cur: any = d;
  for (const part of path.split(".")) {
    if (cur == null) return fallback;
    cur = cur[part];
  }
  return typeof cur === "string" && cur.trim() ? cur : fallback;
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-slate-700 dark:text-slate-300">
        {children}
      </div>
    </section>
  );
}

export function PrivacyBody() {
  const { t } = useLanguage();
  const p: PrivacyDict = (t as any)?.privacy ?? {};

  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        {pick(p, "title", "Privacy")}
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-slate-600 dark:text-slate-400">
        {pick(
          p,
          "intro",
          "ZecHub is an open-source education hub for a privacy-preserving currency, so we hold the site itself to the same standard. This page describes, plainly, exactly who can observe that you visited — no more, no less."
        )}
      </p>

      <Section
        title={pick(p, "noTrack.title", "We do not track you")}
      >
        <p>
          {pick(
            p,
            "noTrack.body",
            "There are no analytics, no advertising, no tracking cookies, no fingerprinting, and no third-party trackers on this site. Reading the wiki requires no account, and we build no profile of you. We do not opt you into browser ad-topics APIs (they are disabled site-wide)."
          )}
        </p>
      </Section>

      <Section
        title={pick(p, "connection.title", "Your connection to the site")}
      >
        <p>
          {pick(
            p,
            "connection.body",
            "The site is served by our hosting provider (Vercel), which — like any web host — processes the network requests needed to deliver each page and keeps short-lived operational logs. Connections are HTTPS-only (enforced via HSTS). When you click a link that leaves the site, your browser sends only the originating site, never the specific page you were on."
          )}
        </p>
      </Section>

      <Section
        title={pick(p, "assets.title", "Images, fonts, and assets")}
      >
        <p>
          {pick(
            p,
            "assets.body",
            "Fonts and the images on our pages are hosted by us and load from this domain, so rendering a page does not announce your visit to a content network. The only deliberate exceptions are a small number of logos served by Wikimedia and live status badges from shields.io — both chosen as privacy-respecting sources."
          )}
        </p>
      </Section>

      <Section
        title={pick(p, "embeds.title", "Embeds load only when you ask")}
      >
        <p>
          {pick(
            p,
            "embeds.body",
            "Embedded videos (YouTube) and interactive maps load behind a click-to-load placeholder. Until you explicitly click to load one, nothing about your visit is sent to those services. Once you load an embed, it becomes a direct connection to that third party, which operates under its own privacy policy."
          )}
        </p>
      </Section>

      <Section
        title={pick(
          p,
          "features.title",
          "Optional features you choose to use"
        )}
      >
        <ul className="list-disc space-y-2 pl-5">
          <li>
            <strong>{pick(p, "features.myPath.name", "My Path")}</strong>{" "}
            {pick(
              p,
              "features.myPath.body",
              "asks before saving your chosen learning path, completed steps, and saved pages in this browser's local storage. If you decline, progress is kept in memory until the page is refreshed or closed. My Path does not send this data to ZecHub for tracking. Anyone with access to this browser profile may be able to see saved data. Use Clear all in My Path or clear this site's browser data to remove it and withdraw your choice."
            )}
          </li>
          <li>
            <strong>
              {pick(p, "features.desktop.name", "Desktop interface")}
            </strong>{" "}
            {pick(
              p,
              "features.desktop.body",
              "loads a separately hosted app when you select it. Its host receives normal network requests, including your IP address and the pages opened in that interface."
            )}
          </li>
          <li>
            <strong>{pick(p, "features.newsletter.name", "Newsletter")}</strong>{" "}
            {pick(
              p,
              "features.newsletter.body",
              "— if you subscribe, we store the email address you provide, for the newsletter only."
            )}
          </li>
          <li>
            <strong>{pick(p, "features.likes.name", "Wallet “likes”")}</strong>{" "}
            {pick(
              p,
              "features.likes.body",
              "— if you like an item, the server records that a vote happened, keyed by a hash of your IP address plus that item, purely to stop duplicate votes. It is not tied to your identity or used to track you across the site."
            )}
          </li>
          <li>
            <strong>
              {pick(p, "features.assistant.name", "AI assistant")}
            </strong>{" "}
            {pick(
              p,
              "features.assistant.body",
              "— the built-in assistant is disabled by default; it only activates if the operator configures a model-provider key. When active, it sends your question and the page you are on to that third-party provider to generate an answer, and the interface makes that clear before you use it."
            )}
          </li>
        </ul>
      </Section>

      <Section title={pick(p, "openSource.title", "Open source")}>
        <p>
          {pick(
            p,
            "openSource.bodyBefore",
            "Everything here is public. You can read and audit the site's code and this page's claims in our repositories on"
          )}{" "}
          <a
            href="https://github.com/ZecHub"
            target="_blank"
            rel="noreferrer"
            className="font-medium text-blue-700 underline decoration-dashed hover:text-blue-800 dark:text-blue-300 dark:hover:text-blue-200"
          >
            GitHub
          </a>
          {pick(
            p,
            "openSource.bodyAfter",
            ". This statement describes the site's current behaviour and is updated when that behaviour changes."
          )}
        </p>
      </Section>
    </main>
  );
}
