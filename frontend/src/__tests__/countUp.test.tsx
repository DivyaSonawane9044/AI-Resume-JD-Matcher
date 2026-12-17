import { afterEach, describe, expect, it } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { CountUp } from "../components/dashboard/CountUp";
import { countUpValue, REDUCED_MOTION_QUERY } from "../components/dashboard/useCountUp";
import { mockMatchMedia } from "./matchMedia";

let restore: (() => void) | undefined;
afterEach(() => restore?.());

describe("count-up", () => {
  it("eases from 0 to the target and never overshoots", () => {
    expect(countUpValue(80, 0)).toBe(0);
    expect(countUpValue(80, 0.5)).toBeGreaterThan(40); // ease-out: past halfway at half time
    expect(countUpValue(80, 1)).toBe(80);
    expect(countUpValue(80, 3)).toBe(80);
  });

  it("starts low and counts up to the value, with the final value for screen readers", async () => {
    restore = mockMatchMedia(() => false);
    render(<CountUp value={73} />);
    expect(Number(screen.getByTestId("count-up").textContent)).toBeLessThan(73);
    expect(screen.getByText("73", { selector: ".sr-only" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("count-up")).toHaveTextContent("73"));
  });

  it("shows the value immediately when the user prefers reduced motion", () => {
    restore = mockMatchMedia((q) => q === REDUCED_MOTION_QUERY);
    render(<CountUp value={58} suffix="%" />);
    expect(screen.getByTestId("count-up")).toHaveTextContent("58%");
  });
});
