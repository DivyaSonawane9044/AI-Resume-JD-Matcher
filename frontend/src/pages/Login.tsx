import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { AuthCard } from "../components/layout/AuthCard";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { FormAlert } from "../components/ui/Alert";
import { DemoButton } from "../components/auth/DemoButton";
import { useLogin } from "../hooks/useAuth";
import { errorMessage, fieldErrors } from "../lib/errors";
import { safeNext } from "../lib/safeRedirect";

export default function Login() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const login = useLogin();
  const [demoError, setDemoError] = useState<string | null>(null);
  const errors = fieldErrors(login.error);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setDemoError(null);
    login.mutate(
      { email: String(form.get("email")), password: String(form.get("password")) },
      { onSuccess: () => navigate(safeNext(params.get("next")), { replace: true }) },
    );
  }

  return (
    <AuthCard title="Welcome back" description="Log in to see your analyses.">
      <FormAlert message={demoError ?? errorMessage(login.error)} />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input label="Email" name="email" type="email" autoComplete="email" required error={errors.email} />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          error={errors.password}
        />
        <Button type="submit" className="w-full" loading={login.isPending}>
          Log in
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-fg-muted" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <DemoButton className="w-full" onDemoError={setDemoError} autoFocus={params.get("demo") === "1"}>
        Continue with demo account
      </DemoButton>

      <p className="mt-6 text-center text-sm text-fg-muted">
        No account yet?{" "}
        <Link to="/signup" className="font-medium text-accent-text underline-offset-4 hover:underline">
          Create one
        </Link>
      </p>
    </AuthCard>
  );
}
