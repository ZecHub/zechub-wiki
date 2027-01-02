import { getRequestConfig } from "next-intl/server";
import { hasLocale } from "next-intl";

import { getCompleteDictionary } from "@/lib/completeDictionary";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  // `requestLocale` typically corresponds to the `[locale]` segment.
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;

  return {
    locale,
    // The same object the layout sends, so the texts are in the page only once.
    messages: await getCompleteDictionary(locale),
  };
});
