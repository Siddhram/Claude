import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nexentia | PDF Intelligence",
  description: "Upload PDFs to Cloudinary, index into Pinecone vector storage, and query data with precision.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="font-sans h-full overflow-hidden bg-white text-neutral-950">
        {children}
      </body>
    </html>
  );
}
