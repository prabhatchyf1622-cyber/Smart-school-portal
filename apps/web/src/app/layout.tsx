import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';

export const metadata: Metadata = {
  title: 'Smart School Administrative System — Exhibition Demo',
  description:
    'Integrated Smart School ecosystem with Administrative Website, Teacher Workspace, and Consumer Parent-Student Experience using fictional demonstration data.'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="demo-banner">
          <span>
            <strong>DEMONSTRATION DATA ONLY</strong> — Neutral Demo Identity (Horizon Academy). No real
            personal, student, or financial records.
          </span>
          <span>Payment, SMS, Email &amp; Video use clearly labelled Sandbox Adapters</span>
        </div>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
