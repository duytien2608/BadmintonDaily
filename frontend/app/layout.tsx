import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Badminton Daily",
  description: "Badminton matchmaking and management",
};

import { Providers } from "./providers";
import { Toaster } from "react-hot-toast";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
        <Toaster 
          position="top-right" 
          toastOptions={{ 
            style: {
              background: '#1e293b',
              color: '#fff',
              border: '1px solid #334155'
            }
          }} 
        />
      </body>
    </html>
  );
}
