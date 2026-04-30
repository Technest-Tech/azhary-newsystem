import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import "./components.css";
import ToastContainer from "@/components/ui/Toast";
import I18nProvider from "./i18nProvider";
import Providers from "./providers";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

export const metadata: Metadata = {
  title: "Azhary Academy Management System",
  description: "Modern academy management system",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" dir="ltr" data-theme="light" suppressHydrationWarning>
      <body className={inter.variable}>
        <I18nProvider>
          <Providers>
            {children}
            <ToastContainer />
          </Providers>
        </I18nProvider>
      </body>
    </html>
  );
}
