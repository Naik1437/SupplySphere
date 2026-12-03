import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SupplySphere | Manufacturing Operations',
  description: 'Procurement, inventory, production, and quality in one operations workspace.'
};
export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}