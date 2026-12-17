import { beforeEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ThemeToggle } from "../components/layout/ThemeToggle";
import { mockLoggedOut, renderWithProviders } from "./renderWithProviders";

describe("<ThemeToggle />", () => {
  beforeEach(mockLoggedOut);

  it("switches to dark theme, updates its label, and remembers the choice", async () => {
    renderWithProviders(<ThemeToggle />);

    await userEvent.click(screen.getByRole("button", { name: /switch to dark theme/i }));

    expect(document.documentElement).toHaveClass("dark");
    expect(localStorage.getItem("rjm-theme")).toBe("dark");
    expect(screen.getByRole("button", { name: /switch to light theme/i })).toBeInTheDocument();
  });
});
