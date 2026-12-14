import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AURUM-OS // Terminal Vault',
  description: 'Terminal-based personal knowledge vault with backlinks, queries, and media.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="antialiased">{children}</body>
    </html>
  );
}