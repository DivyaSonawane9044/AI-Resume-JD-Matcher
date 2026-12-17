import { Link } from "react-router";
import { AlertCircle, RefreshCw } from "lucide-react";
import { Divya } from "../divya/Divya";
import { EmptyState } from "../ui/EmptyState";
import { Skeleton } from "../ui/Skeleton";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { buttonClasses } from "../ui/buttonStyles";
import type { NextAction } from "./nextAction";

/** Mirrors the real grid so nothing jumps when data arrives. */
export function DashboardSkeleton() {
  return (
    <div className="space-y-8" aria-busy="true" aria-label="Loading your dashboard">
      <Skeleton className="h-32 rounded-card" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32 rounded-card" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 rounded-card lg:col-span-2" />
        <Skeleton className="h-80 rounded-card" />
      </div>
    </div>
  );
}

/** No analyses yet: Divya plus the first next action. */
export function DashboardEmpty({ action }: { action: NextAction }) {
  return (
    <EmptyState
      illustration={<Divya mood="waving" size={112} />}
      title={action.title}
      description={action.description}
      action={
        <Link to={action.to} className={buttonClasses({ variant: "brand" })}>
          {action.cta}
        </Link>
      }
    />
  );
}

export function DashboardError({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  return (
    <Card role="alert" className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-danger-soft text-danger" aria-hidden>
        <AlertCircle className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-fg">We couldn't load your dashboard</h2>
      <p className="mt-2 max-w-md text-sm text-fg-muted">Check your connection and try again. Your analyses are safe.</p>
      <Button className="mt-6" onClick={onRetry} loading={retrying} leftIcon={<RefreshCw className="h-4 w-4" aria-hidden />}>
        Try again
      </Button>
    </Card>
  );
}
