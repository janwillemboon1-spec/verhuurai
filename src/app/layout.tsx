import type { Metadata } from "next";
import { Fraunces, DM_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { AlleenOpSite } from "@/components/AlleenOpSite";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Boni - Jouw Airbnb advertentie geoptimaliseerd door een expert.",
  description:
    "Boni analyseert jouw Airbnb advertentie en geeft je concrete verbeterpunten, herschreven teksten en een eerlijk rapport.",
  keywords: "airbnb optimalisatie, advertentie verbeteren, verhuurder tips, boni analyse",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const messages = await getMessages();

  return (
    <html lang="nl" className={`${fraunces.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen flex flex-col bg-background text-text-primary">
        <NextIntlClientProvider messages={messages}>
          <AlleenOpSite><Navbar /></AlleenOpSite>
          <main className="flex-1 pt-16">{children}</main>
          <AlleenOpSite><Footer /></AlleenOpSite>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
