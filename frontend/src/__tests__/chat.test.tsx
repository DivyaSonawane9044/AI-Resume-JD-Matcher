import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { createSseParser } from "../lib/sse";
import { Markdown } from "../components/chat/Markdown";

describe("createSseParser", () => {
  it("reassembles events split across network chunks", () => {
    const parse = createSseParser();
    expect(parse('event: meta\ndata: {"source":"gem')).toEqual([]);
    expect(parse('ini"}\n\nevent: delta\ndata: {"text":"Hi"}\n\nevent: del')).toEqual([
      { event: "meta", data: { source: "gemini" } },
      { event: "delta", data: { text: "Hi" } },
    ]);
    expect(parse('ta\ndata: {"text":" there\\n"}\n\n')).toEqual([{ event: "delta", data: { text: " there\n" } }]);
  });
});

describe("<Markdown />", () => {
  it("renders bold text and numbered lists", () => {
    render(<Markdown text={"Your score is **62/100**.\n\n1. Add Docker\n2. Quantify results"} />);
    expect(screen.getByText("62/100").tagName).toBe("STRONG");
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Add Docker", "Quantify results"]);
  });

  it("never turns model output into HTML", () => {
    const { container } = render(<Markdown text={'<img src=x onerror="alert(1)"> **hi**'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain('<img src=x onerror="alert(1)">');
  });
});
