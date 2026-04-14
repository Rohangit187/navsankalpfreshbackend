import { Toaster } from "react-hot-toast";
import NextTopLoader from "nextjs-toploader";
import { AuthProvider } from "@/context/AuthContext";
import { UserLocationProvider } from "@/context/UserLocationContext";
import Navbar from "@/components/layout/Navbar";
import CategoryStrip from "@/components/layout/CategoryStrip";
import MobileNav from "@/components/layout/MobileNav";
import Footer from "@/components/layout/Footer";
import "@/styles/globals.css";

export const metadata = {
  title: "Nav Sankalp — Find Local Businesses",
  description:
    "India's trusted local business directory. Find restaurants, doctors, salons, plumbers and more near you.",
  themeColor: "#1B3A6B",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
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
