import { useEffect } from "react";
import { Link, useParams } from "react-router";
import { Printer, SearchX } from "lucide-react";
import { PortfolioView } from "../../components/career/PortfolioView";
import { ThemeToggle } from "../../components/layout/ThemeToggle";
import { LogoMark } from "../../components/layout/Logo";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";
import { buttonClasses } from "../../components/ui/buttonStyles";
import { usePublicPortfolio } from "../../hooks/career/usePortfolio";
import { ApiError } from "../../lib/api";
import "./portfolio.print.css";

/** Sets document.title while mounted and restores the previous one afterwards. */
function useDocumentTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}

/**
 * Public one-page portfolio at /p/:slug. No login, no app chrome: its own slim header (print +
 * theme), the portfolio, and a small "Made with ResumeMatch AI" footer. Renders its own <main id="main">.
 */
export default function PublicPortfolio() {
  const { slug = "" } = useParams();
  const { data, isPending, isError, error, refetch } = usePublicPortfolio(slug);
  const notFound = isError && error instanceof ApiError && error.status === 404;

  useDocumentTitle(data ? `${data.name}${data.headline ? ` · ${data.headline}` : ""}` : notFound ? "Portfolio not found" : "Portfolio");

  return (
    <div className="public-portfolio flex min-h-dvh flex-col">
      <header className="print:hidden">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-end gap-1 px-4 pt-4 sm:px-6">
          {data && (
            <Button variant="ghost" size="sm" onClick={() => window.print()} leftIcon={<Printer className="h-4 w-4" aria-hidden />}>
              Print
            </Button>
          )}
          <ThemeToggle />
        </div>
      </header>

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        <div className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
          {isPending ? (
            <div role="status" aria-label="Loading portfolio" className="space-y-5">
              <Skeleton className="h-56 rounded-card" />
              <Skeleton className="h-32 rounded-card" />
              <Skeleton className="h-48 rounded-card" />
            </div>
          ) : data ? (
            <PortfolioView view={data} />
          ) : (
            <div className="flex flex-col items-center rounded-card border border-dashed border-border-strong bg-surface px-6 py-14 text-center">
              <SearchX className="h-8 w-8 text-brand" aria-hidden />
              <h1 className="mt-4 text-xl font-semibold text-fg">{notFound ? "This portfolio isn't available" : "Couldn't load this portfolio"}</h1>
              <p className="mt-2 max-w-md text-sm text-fg-muted">
                {notFound
                  ? "The link may be mistyped, or its owner has unpublished it."
                  : "Check your connection and try again."}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {!notFound && (
                  <Button variant="secondary" onClick={() => void refetch()}>
                    Try again
                  </Button>
                )}
                <Link to="/" className={buttonClasses({ variant: "primary" })}>
                  Go to ResumeMatch AI
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-4xl items-center justify-center px-4 py-5 text-sm text-fg-muted sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2 rounded-lg underline-offset-4 hover:text-fg hover:underline">
            <LogoMark className="h-6 w-6 rounded-[7px]" />
            Made with ResumeMatch AI
          </Link>
        </div>
      </footer>
    </div>
  );
}
