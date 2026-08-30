import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Enterprise E-Sign & Digital Agreement Engine',
  description: 'Next.js 16 + .NET 10 PDFsharp, SHA-256 Hash Chain & WORM Object Lock Engine',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
