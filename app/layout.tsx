import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Prelude - Meeting Prep',
  description: 'Executive-coach style meeting preparation tool',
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




