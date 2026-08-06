import Link from "next/link";

// Public legal pages (Privacy, Terms). Reachable without auth (proxy.ts
// allows /legal). Prose styling is local so it doesn't depend on a
// Tailwind typography plugin.
export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col bg-muted/40">
      <header className="border-b bg-background">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between p-4">
          <Link href="/" className="font-semibold tracking-tight">
            FaithFlow
          </Link>
          <nav className="flex gap-4 text-sm text-muted-foreground">
            <Link
              href="/legal/privacy"
              className="underline-offset-4 hover:underline"
            >
              Privacy
            </Link>
            <Link
              href="/legal/terms"
              className="underline-offset-4 hover:underline"
            >
              Terms
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 p-6">
        <article
          className="
            flex flex-col gap-4 rounded-lg border bg-background p-6 text-sm leading-relaxed
            [&_h1]:text-2xl [&_h1]:font-semibold [&_h1]:tracking-tight
            [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold
            [&_a]:underline [&_a]:underline-offset-4
            [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:pl-5
            [&_p]:text-muted-foreground [&_li]:text-muted-foreground
          "
        >
          {children}
        </article>
      </main>
      <footer className="p-4 text-center text-xs text-muted-foreground">
        Powered by FaithFlow
      </footer>
    </div>
  );
}
