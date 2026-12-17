import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TagInput } from "../components/profile/TagInput";

function Harness({ initial = [] as string[], onChange }: { initial?: string[]; onChange?: (tags: string[]) => void }) {
  const [tags, setTags] = useState(initial);
  return (
    <TagInput
      label="Skills"
      value={tags}
      onChange={(t) => {
        setTags(t);
        onChange?.(t);
      }}
      suggestions={["React", "React Native", "Redux", "Python", "TypeScript"]}
    />
  );
}

const tagNames = () => screen.queryAllByRole("button", { name: /^Remove / }).map((b) => b.getAttribute("aria-label")!.replace("Remove ", ""));

describe("<TagInput />", () => {
  it("filters suggestions and moves through them with the arrow keys", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole("combobox", { name: "Skills" });

    await user.type(input, "re");
    expect(input).toHaveAttribute("aria-expanded", "true");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["React", "React Native", "Redux"]);

    await user.keyboard("{ArrowDown}");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    expect(input).toHaveAttribute("aria-activedescendant", options[0]!.id);
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}"); // wraps around
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowUp}");
    expect(options[2]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(screen.getAllByRole("option")[1]).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{Enter}");
    expect(tagNames()).toEqual(["React Native"]);
    expect(input).toHaveValue("");
  });

  it("adds free text with Enter or comma, ignores duplicates and hides chosen suggestions", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={["React"]} onChange={onChange} />);
    const input = screen.getByRole("combobox", { name: "Skills" });

    await user.type(input, "Svelte Kit{Enter}");
    await user.type(input, "Go,");
    expect(tagNames()).toEqual(["React", "Svelte Kit", "Go"]);

    await user.type(input, "react{Enter}"); // already there (case-insensitive)
    expect(tagNames()).toEqual(["React", "Svelte Kit", "Go"]);

    await user.type(input, "rea");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["React Native"]);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("removes the last tag with Backspace in an empty box, and closes the list with Escape", async () => {
    const user = userEvent.setup();
    render(<Harness initial={["React", "Python"]} />);
    const input = screen.getByRole("combobox", { name: "Skills" });

    await user.click(input);
    await user.keyboard("{Backspace}");
    await waitFor(() => expect(tagNames()).toEqual(["React"])); // after the chip's exit animation

    await user.type(input, "ty");
    expect(screen.getByRole("listbox")).toBeVisible();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(input).toHaveValue("ty"); // Escape doesn't clear the text

    await user.keyboard("{Backspace}");
    expect(tagNames()).toEqual(["React"]); // only removes tags when the box is empty
  });

  it("removes a tag with its button and keeps focus in the input", async () => {
    const user = userEvent.setup();
    render(<Harness initial={["React", "Python"]} />);
    await user.click(screen.getByRole("button", { name: "Remove React" }));
    await waitFor(() => expect(tagNames()).toEqual(["Python"]));
    expect(screen.getByRole("combobox", { name: "Skills" })).toHaveFocus();
  });
});
