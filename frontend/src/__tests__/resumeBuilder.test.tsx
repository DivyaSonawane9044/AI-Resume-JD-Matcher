import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { ResumeEditor } from "../components/resume/ResumeEditor";
import { DesignPanel } from "../components/resume/DesignPanel";
import { ResumeDocument } from "../components/resume/ResumeDocument";
import { AutosaveIndicator } from "../components/resume/AutosaveIndicator";
import { useAutosave } from "../lib/resume/useAutosave";
import { applySuggestion } from "../lib/resume/edit";
import { TEMPLATES } from "../lib/resume/templates";
import type { ResumeDraft } from "../types/resume";

const PHOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

function makeDraft(over: Partial<ResumeDraft> = {}): ResumeDraft {
  return {
    title: "My resume",
    targetRole: "",
    versionLabel: "v1",
    templateId: "modern-corporate",
    theme: { accent: "#1d4ed8", font: "inter", fontScale: 1, spacing: "normal", pageMode: "one", paperSize: "a4" },
    photo: { show: true, shape: "circle" },
    sections: [
      { id: "h", type: "header", title: "Header", visible: true, items: [{ id: "hi", fullName: "Meera Iyer", email: "meera@example.com", phone: "", location: "Chennai", linkedinUrl: "", githubUrl: "", websiteUrl: "" }] },
      { id: "sum", type: "summary", title: "Summary", visible: true, items: [{ id: "t", text: "Product designer turned frontend engineer." }] },
      {
        id: "exp",
        type: "experience",
        title: "Experience",
        visible: true,
        items: [
          { id: "e1", title: "Frontend Engineer", subtitle: "Zenith Labs", location: "", startDate: "2022-01", endDate: "", current: true, url: "", description: "", bullets: ["Built the design system"], tags: [] },
        ],
      },
      { id: "sk", type: "skills", title: "Skills", visible: true, items: [{ id: "g1", label: "Technical", skills: ["React", "CSS"] }] },
    ],
    ...over,
  };
}

function EditorHarness({ initial }: { initial: ResumeDraft }) {
  const [draft, setDraft] = useState(initial);
  return (
    <MemoryRouter>
      <ResumeEditor draft={draft} update={(fn) => setDraft(fn)} onSuggest={() => {}} />
      <output data-testid="order">{draft.sections.map((s) => s.type).join(",")}</output>
    </MemoryRouter>
  );
}

describe("resume editor", () => {
  it("reorders sections with the Move up/down buttons (header stays first)", async () => {
    const user = userEvent.setup();
    render(<EditorHarness initial={makeDraft()} />);
    const order = () => screen.getByTestId("order").textContent;
    expect(order()).toBe("header,summary,experience,skills");

    await user.click(screen.getByRole("button", { name: "Move Experience up" }));
    expect(order()).toBe("header,experience,summary,skills");

    await user.click(screen.getByRole("button", { name: "Move Summary down" }));
    expect(order()).toBe("header,experience,skills,summary");

    // The first movable section can't go above the header; the last can't go further down.
    expect(screen.getByRole("button", { name: "Move Experience up" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Move Summary down" })).toBeDisabled();
    // Every section also has a keyboard-accessible drag handle.
    expect(screen.getByRole("button", { name: "Drag to reorder Skills" })).toBeInTheDocument();
  });

  it("hides, renames and removes a section", async () => {
    const user = userEvent.setup();
    render(<EditorHarness initial={makeDraft()} />);
    await user.click(screen.getByRole("button", { name: "Hide Skills" }));
    expect(screen.getByRole("button", { name: "Show Skills" })).toHaveAttribute("aria-pressed", "true");

    const titles = screen.getAllByLabelText("Section title");
    await user.clear(titles[0]!);
    await user.type(titles[0]!, "Profile");
    expect(screen.getByRole("button", { name: "Remove Profile" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove Profile" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove" }));
    expect(screen.getByTestId("order").textContent).toBe("header,experience,skills");
  });
});

function DesignHarness({ initial, hasPhoto = true }: { initial: ResumeDraft; hasPhoto?: boolean }) {
  const [draft, setDraft] = useState(initial);
  return (
    <MemoryRouter>
      <DesignPanel draft={draft} update={(fn) => setDraft(fn)} hasProfilePhoto={hasPhoto} />
      <ResumeDocument resume={draft} photoUrl={hasPhoto ? PHOTO : null} />
      <output data-testid="sections">{JSON.stringify(draft.sections)}</output>
    </MemoryRouter>
  );
}

describe("design panel", () => {
  it("disables the photo toggle on ATS templates and explains why", () => {
    render(<DesignHarness initial={makeDraft({ templateId: "ats-professional" })} />);
    const toggle = screen.getByRole("switch", { name: "Show my photo" });
    expect(toggle).toBeDisabled();
    expect(toggle).not.toBeChecked();
    expect(screen.getByText(/doesn't use a photo/)).toBeInTheDocument();
    expect(document.querySelector(".rdoc-photo")).toBeNull();
  });

  it("enables the photo on photo templates, and links to the profile when there is no photo", () => {
    const { unmount } = render(<DesignHarness initial={makeDraft({ templateId: "modern-corporate" })} />);
    expect(screen.getByRole("switch", { name: "Show my photo" })).toBeEnabled();
    expect(document.querySelector(".rdoc-photo")).not.toBeNull();
    unmount();

    render(<DesignHarness initial={makeDraft({ templateId: "modern-corporate" })} hasPhoto={false} />);
    expect(screen.getByRole("switch", { name: "Show my photo" })).toBeDisabled();
    expect(screen.getByRole("link", { name: "Add a photo in your profile" })).toHaveAttribute("href", "/profile");
  });

  it("switching template keeps all the data and applies the template's colour and font", async () => {
    const user = userEvent.setup();
    const initial = makeDraft();
    render(<DesignHarness initial={initial} />);
    const doc = document.querySelector(".rdoc")!;
    expect(doc).toHaveAttribute("data-template", "modern-corporate");

    await user.selectOptions(screen.getByLabelText("Template"), "creative-professional");
    expect(document.querySelector(".rdoc")).toHaveAttribute("data-template", "creative-professional");
    expect(document.querySelector(".rdoc")).toHaveAttribute("data-layout", "sidebar");
    expect(screen.getByTestId("sections").textContent).toBe(JSON.stringify(initial.sections));
    const rdoc = document.querySelector(".rdoc")!;
    expect(within(rdoc as HTMLElement).getByText("Meera Iyer")).toBeInTheDocument();
    expect(within(rdoc as HTMLElement).getByText("Built the design system")).toBeInTheDocument();
    expect((rdoc as HTMLElement).style.getPropertyValue("--r-accent")).toBe("#c2410c");
    expect(screen.getByText(/Not ATS-safe/)).toBeInTheDocument();
  });
});

describe("templates", () => {
  it("has 15 templates with unique ids; two-column layouts are never ATS-safe and ATS templates never show photos", () => {
    expect(TEMPLATES).toHaveLength(15);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(15);
    for (const t of TEMPLATES) {
      if (t.layout === "sidebar") expect(t.atsSafe).toBe(false);
      if (t.category === "ATS") expect(t.supportsPhoto).toBe(false);
    }
  });
});

describe("applySuggestion", () => {
  it("replaces the bullet a suggestion was written for, or appends a new one", () => {
    const d = makeDraft();
    const res = { target: "experience" as const, sectionId: "exp", itemIndex: 0 };
    const replaced = applySuggestion(d, res, { id: "s1", text: "x", original: "Built the design system", needsReview: false, reviewNotes: [] }, "Built a design system used by [N] teams");
    const exp = replaced.sections.find((s) => s.id === "exp")!;
    expect(exp.type === "experience" && exp.items[0]!.bullets).toEqual(["Built a design system used by [N] teams"]);

    const added = applySuggestion(d, res, { id: "s2", text: "Led accessibility audits", original: "", needsReview: false, reviewNotes: [] }, "Led accessibility audits");
    const exp2 = added.sections.find((s) => s.id === "exp")!;
    expect(exp2.type === "experience" && exp2.items[0]!.bullets).toHaveLength(2);
    expect(d.sections[2]).toEqual(makeDraft().sections[2]); // input untouched
  });
});

function AutosaveHarness({ save }: { save: (v: string) => Promise<unknown> }) {
  const [value, setValue] = useState("first");
  const auto = useAutosave(value, save, { delay: 30 });
  return (
    <>
      <label>
        Title
        <input value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <AutosaveIndicator status={auto.status} errorMessage={auto.error ? (auto.error as Error).message : null} onRetry={() => void auto.retry()} />
    </>
  );
}

describe("autosave indicator", () => {
  it("shows Saving… then Saved, and an error with Retry that recovers", async () => {
    const user = userEvent.setup();
    let fail = false;
    let release: () => void = () => {};
    const save = vi.fn(
      (_v: string) =>
        new Promise<void>((resolve, reject) => {
          release = () => (fail ? reject(new Error("Network down")) : resolve());
        }),
    );
    render(<AutosaveHarness save={save} />);
    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText("Title"), "!");
    expect(screen.getByText("Saving…")).toBeInTheDocument();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save).toHaveBeenLastCalledWith("first!");
    release();
    expect(await screen.findByText("Saved")).toBeInTheDocument();

    fail = true;
    await user.type(screen.getByLabelText("Title"), "?");
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
    release();
    expect(await screen.findByText(/Couldn't save: Network down/)).toBeInTheDocument();

    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(3));
    expect(save).toHaveBeenLastCalledWith("first!?");
    release();
    expect(await screen.findByText("Saved")).toBeInTheDocument();
  });
});
