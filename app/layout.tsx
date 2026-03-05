import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    template: "%s | RoleRaccoon",
    default: "RoleRaccoon — Toronto Tech Jobs, Ghost-Free",
  },
  description:
    "Find SWE, Data & Research jobs in Toronto. RoleRaccoon filters out ghost postings so every listing you see is actively accepting applications.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full bg-gray-50">
      <body className="h-full font-sans antialiased">
        <header className="border-b border-gray-200 bg-white shadow-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
            <a href="/" className="flex items-center gap-2 group">
              <span className="text-2xl select-none" aria-hidden>
                🦝
              </span>
              <span className="text-xl font-bold tracking-tight text-raccoon-700 group-hover:text-raccoon-500 transition-colors">
                {process.env.NEXT_PUBLIC_APP_NAME ?? "RoleRaccoon"}
              </span>
            </a>
            <nav className="flex items-center gap-6 text-sm font-medium text-gray-600">
              <a href="/" className="hover:text-raccoon-600 transition-colors">
                Jobs
              </a>
              <a href="/admin" className="hover:text-raccoon-600 transition-colors">
                Admin
              </a>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
        <footer className="mt-16 border-t border-gray-200 bg-white py-6 text-center text-xs text-gray-400">
          RoleRaccoon scrapes public job boards respectfully. Always verify listings before
          applying.
        </footer>
      </body>
    </html>
  );
}
