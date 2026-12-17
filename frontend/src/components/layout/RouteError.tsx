import { isRouteErrorResponse, useRouteError } from "react-router";
import { buttonClasses } from "../ui/buttonStyles";

/** Shown instead of a blank screen if a page throws while rendering. */
export function RouteError() {
  const error = useRouteError();
  const message = isRouteErrorResponse(error)
    ? `${error.status} · ${error.statusText}`
    : "An unexpected error occurred while showing this page.";

  if (import.meta.env.DEV) console.error(error);

  return (
    <div role="alert" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <p className="text-sm font-medium text-accent-text">Something went wrong</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-fg">We hit a snag</h1>
      <p className="mt-3 text-fg-muted">{message} Try reloading. If it keeps happening, head back home.</p>
      <div className="mt-8 flex gap-3">
        <button type="button" onClick={() => window.location.reload()} className={buttonClasses()}>
          Reload page
        </button>
        <a href="/" className={buttonClasses({ variant: "secondary" })}>
          Go home
        </a>
      </div>
    </div>
  );
}
