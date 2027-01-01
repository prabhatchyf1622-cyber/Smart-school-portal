import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/auth-context';

export const metadata: Metadata = {
  title: 'The Alupi Vidyapeeth Academy — New Area, Rafiganj',
  description:
    'Integrated Smart School ecosystem for The Alupi Vidyapeeth Academy, New Area, Rafiganj — Administrative Website, Teacher Workspace, and Consumer Parent–Student Portal.',
  icons: {
    icon: '/ava-logo.png'
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="demo-banner">
          <span>
            <strong>THE ALUPI VIDYAPEETH ACADEMY</strong> — New Area, Rafiganj &bull; Integrated Smart
            School Portal
          </span>
          <span>Live Cloud System &bull; Sandbox Adapters for Demo Safety</span>
        </div>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
