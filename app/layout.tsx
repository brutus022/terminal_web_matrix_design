export const metadata = {
  title: "brutus022 Terminal",
  description: "Terminal-style site (Next.js + Tailwind)",
};

import "./globals.css";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
