import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { AuthCard } from "../components/layout/AuthCard";
import { Input } from "../components/ui/Input";
import { Button } from "../components/ui/Button";
import { FormAlert } from "../components/ui/Alert";
import { DemoButton } from "../components/auth/DemoButton";
import { useSignup } from "../hooks/useAuth";
import { errorMessage, fieldErrors } from "../lib/errors";

export default function Signup() {
  const navigate = useNavigate();
  const signup = useSignup();
  const [demoError, setDemoError] = useState<string | null>(null);
  const errors = fieldErrors(signup.error);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setDemoError(null);
    signup.mutate(
      { name: String(form.get("name")), email: String(form.get("email")), password: String(form.get("password")) },
      { onSuccess: () => navigate("/onboarding", { replace: true }) },
    );
  }

  return (
    <AuthCard title="Create your account" description="Start matching your resume to jobs in minutes.">
      <FormAlert message={demoError ?? errorMessage(signup.error)} />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Input label="Full name" name="name" autoComplete="name" required error={errors.name} />
        <Input label="Email" name="email" type="email" autoComplete="email" required error={errors.email} />
        <Input
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
        />
        <Button type="submit" className="w-full" loading={signup.isPending}>
          Create account
        </Button>
      </form>

      <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-wide text-fg-muted" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      <DemoButton className="w-full" onDemoError={setDemoError}>
        Explore with the demo account
      </DemoButton>

      <p className="mt-6 text-center text-sm text-fg-muted">
        Already have an account?{" "}
        <Link to="/login" className="font-medium text-accent-text underline-offset-4 hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
