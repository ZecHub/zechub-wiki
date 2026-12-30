import { redirect } from "@/i18n/navigation";
import { genMetadata, getBanner } from "@/lib/helpers";
import { Metadata } from "next";

export const metadata: Metadata = genMetadata({
  title: "Hardware Wallets for Zcash | ZecHub",
  description:
    "Secure your Zcash with hardware wallets supporting cold storage and shielded addresses.",
  url: "https://zechub.wiki/hardware-wallets",
  image: getBanner("using-zcash") || "/content-banners/usingzcash.png",
});

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect({ href: "/wallets?device=Hardware", locale });
}
