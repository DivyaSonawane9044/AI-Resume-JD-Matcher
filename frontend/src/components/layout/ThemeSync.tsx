import { useEffect } from "react";
import { useMe } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";

/** When a user with a saved theme logs in, apply it (their choice follows them across devices). */
export function ThemeSync() {
  const { data: user } = useMe();
  const { theme, setTheme } = useTheme();
  const saved = user?.theme;

  useEffect(() => {
    if (saved && saved !== theme) setTheme(saved);
    // Only react to the saved value changing (login / user switch), not to local toggles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saved, user?.id]);

  return null;
}
