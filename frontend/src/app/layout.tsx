import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { CartProvider } from "@/components/shop/CartProvider";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import "./globals.css";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL, STORE } from "@/lib/site";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Wellspring-Medix Pharmacy · Online pharmacy in Surulere, Lagos",
    template: "%s · Wellspring-Medix Pharmacy",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: [
    "pharmacy Lagos", "online pharmacy Nigeria", "pharmacy Surulere", "buy medicine online Lagos",
    "upload prescription online", "pharmacist advice Nigeria", "vitamins Lagos", "health devices Nigeria",
    "Wellspring-Medix",
  ],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "en_NG",
    url: "/",
    siteName: SITE_NAME,
    title: "Wellspring-Medix Pharmacy · Online pharmacy in Surulere, Lagos",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Wellspring-Medix Pharmacy",
    description: SITE_DESCRIPTION,
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large" } },
  formatDetection: { telephone: true, email: false, address: true },
};

const pharmacyJsonLd = {
  "@context": "https://schema.org",
  "@type": "Pharmacy",
  name: SITE_NAME,
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  telephone: STORE.telephone,
  address: {
    "@type": "PostalAddress",
    streetAddress: STORE.streetAddress,
    addressLocality: STORE.locality,
    addressRegion: STORE.region,
    postalCode: STORE.postalCode,
    addressCountry: STORE.country,
  },
  openingHoursSpecification: {
    "@type": "OpeningHoursSpecification",
    dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    opens: STORE.opens,
    closes: STORE.closes,
  },
  paymentAccepted: "Cash, Card, Bank transfer",
  currenciesAccepted: "NGN",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${outfit.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(pharmacyJsonLd).replace(/</g, "\\u003c") }} />
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-white"
        >
          Skip to content
        </a>
        <CartProvider>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
        </CartProvider>
      </body>
    </html>
  );
}
