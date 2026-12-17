import type { ReactNode } from "react";
import { Card } from "../ui/Card";

export function AuthCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-md flex-col px-4 py-12 sm:py-20">
      <Card className="p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight text-fg">{title}</h1>
        <p className="mt-2 text-fg-muted">{description}</p>
        <div className="mt-8">{children}</div>
      </Card>
    </div>
  );
}
