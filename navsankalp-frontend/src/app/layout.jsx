import { Toaster } from "react-hot-toast";
import NextTopLoader from "nextjs-toploader";
import { AuthProvider } from "@/context/AuthContext";
import { UserLocationProvider } from "@/context/UserLocationContext";
import Navbar from "@/components/layout/Navbar";
import CategoryStrip from "@/components/layout/CategoryStrip";
import MobileNav from "@/components/layout/MobileNav";
import Footer from "@/components/layout/Footer";
import OutOfJaipurModal from "@/components/ui/OutOfJaipurModal";
import "@/styles/globals.css";

export const metadata = {
  title: "Navsankalp — Dil se Dhondo, Yahi Mile",
  description:
    "Navsankalp — Jaipur's trusted local business directory. Find Doctors, Restaurants, Salons, Real Estate, Plumbers, Hotels, Lawyers, Gyms and more near you. Book appointments online. Dil se Dhondo, Yahi Mile.",
  themeColor: "#1B3A6B",
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/icon.png",
  },
  keywords: [
    "local business directory Jaipur",
    "find doctors near me Jaipur",
    "restaurants Jaipur",
    "salons Jaipur",
    "real estate Jaipur",
    "plumbers Jaipur",
    "book appointment Jaipur",
    "Navsankalp",
    "navsankalp",
    "business listing India",
  ],
  openGraph: {
    title: "Navsankalp — Dil se Dhondo, Yahi Mile",
    description:
      "Jaipur's trusted local business directory. Find Doctors, Restaurants, Salons, Real Estate, Plumbers and more. Book appointments online.",
    url: "https://navsankalp.com",
    siteName: "Navsankalp",
    images: [
      {
        url: "https://navsankalp.com/logo2.png",
        width: 1200,
        height: 630,
        alt: "Navsankalp — Dil se Dhondo, Yahi Mile",
      },
    ],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Navsankalp — Dil se Dhondo, Yahi Mile",
    description:
      "Jaipur's trusted local business directory. Find Doctors, Restaurants, Salons, Real Estate and more.",
    images: ["https://navsankalp.com/logo2.png"],
  },
  alternates: {
    canonical: "https://navsankalp.com",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://navsankalp.com/#organization",
      name: "Navsankalp",
      url: "https://navsankalp.com",
      logo: {
        "@type": "ImageObject",
        url: "https://navsankalp.com/logo2.png",
      },
      description:
        "Navsankalp is Jaipur's trusted local business directory. Find Doctors, Restaurants, Salons, Real Estate, Plumbers, Hotels and more.",
      areaServed: {
        "@type": "City",
        name: "Jaipur",
      },
      sameAs: [],
    },
    {
      "@type": "WebSite",
      "@id": "https://navsankalp.com/#website",
      url: "https://navsankalp.com",
      name: "Navsankalp",
      description:
        "Dil se Dhondo, Yahi Mile — Jaipur's Local Business Directory",
      publisher: { "@id": "https://navsankalp.com/#organization" },
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate:
            "https://navsankalp.com/search?q={search_term_string}&city=Jaipur",
        },
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body>
        <NextTopLoader
          color="#E8763A"
          height={3}
          showSpinner={false}
          shadow="0 0 10px #E8763A,0 0 5px #E8763A"
        />
        <AuthProvider>
          <UserLocationProvider>
            <Navbar />
            {/* <CategoryStrip /> */}
            <main>{children}</main>
            <Footer />
            <MobileNav />
            <OutOfJaipurModal />
            <Toaster
              position="bottom-right"
              toastOptions={{
                style: {
                  background: "#1B3A6B",
                  color: "white",
                  fontFamily: "'Plus Jakarta Sans', sans-serif",
                  fontSize: "13px",
                  fontWeight: 600,
                  borderLeft: "4px solid #E8763A",
                  borderRadius: "10px",
                },
              }}
            />
          </UserLocationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
