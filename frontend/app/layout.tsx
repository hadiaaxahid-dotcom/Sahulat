import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Sahulat — Everyday services, one smart platform',
  description: 'Book trusted local professionals and manage everyday services with Sahulat.'
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
