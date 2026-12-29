import { redirect } from "@/i18n/navigation";
import { genMetadata, getBanner } from "@/lib/helpers";
import { Metadata } from "next";

export const metadata: Metadata = genMetadata({
  title: "Mobile Wallets for Zcash | ZecHub",
  description:
    "Find mobile wallets supporting Zcash (ZEC) shielded transactions on iOS and Android.",
  url: "https://zechub.wiki/mobile-wallets",
  image: getBanner("using-zcash") || "/content-banners/usingzcash.png",
});

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect({ href: "/wallets?device=Mobile", locale });
}
