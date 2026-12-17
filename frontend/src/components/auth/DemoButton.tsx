import { useNavigate } from "react-router";
import { PlayCircle } from "lucide-react";
import { Button, type ButtonProps } from "../ui/Button";
import { useDemoLogin } from "../../hooks/useAuth";
import { errorMessage } from "../../lib/errors";

/** One-click sign-in to the seeded demo account. */
export function DemoButton({ children = "Try the demo", onDemoError, ...props }: ButtonProps & { onDemoError?: (msg: string) => void }) {
  const demo = useDemoLogin();
  const navigate = useNavigate();

  return (
    <Button
      variant="secondary"
      loading={demo.isPending}
      leftIcon={<PlayCircle className="h-4 w-4" aria-hidden />}
      onClick={() =>
        demo.mutate(undefined, {
          onSuccess: () => navigate("/dashboard"),
          onError: (e) => onDemoError?.(errorMessage(e) ?? "Demo login failed."),
        })
      }
      {...props}
    >
      {children}
    </Button>
  );
}
