import { afterEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes } from "react-router";
import Documents from "../../pages/career/Documents";
import { DocumentsPanel } from "../../components/career/DocumentsPanel";
import { ToastProvider } from "../../components/ui/ToastProvider";
import { renderWithProviders } from "../renderWithProviders";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const doc = (id: string, name: string, category: string, mimeType: string, previewable: boolean) => ({
  id,
  name,
  category,
  mimeType,
  size: 245_760,
  notes: "",
  expiresAt: null,
  downloadPath: `/api/documents/${id}/download`,
  previewPath: previewable ? `/api/documents/${id}/preview` : null,
  createdAt: "2026-11-02T10:00:00.000Z",
  updatedAt: "2026-11-02T10:00:00.000Z",
});

const DOCS = [
  doc("d1", "AWS Certificate.pdf", "certificate", "application/pdf", true),
  doc("d2", "Offer letter.docx", "offer-letter", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", false),
  doc("d3", "Aadhaar.png", "id-proof", "image/png", true),
];

function mockApi() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input), "http://localhost");
    if (url.pathname === "/api/documents/usage") return json({ usedBytes: 30 * 1024 * 1024, limitBytes: 100 * 1024 * 1024, maxFileBytes: 10 * 1024 * 1024, count: 3 });
    if (url.pathname === "/api/documents") {
      const category = url.searchParams.get("category");
      return json({ documents: category ? DOCS.filter((d) => d.category === category) : DOCS });
    }
    return json({ error: { code: "NOT_FOUND", message: "nope" } }, 404);
  });
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

describe("Documents page", () => {
  it("lists documents with usage, filters by category and opens a sandboxed PDF preview", async () => {
    const fetchMock = mockApi();
    renderWithProviders(
      <ToastProvider>
        <Routes>
          <Route path="/documents" element={<Documents />} />
        </Routes>
      </ToastProvider>,
      { route: "/documents" },
    );

    const list = await screen.findByRole("list", { name: "Your documents" });
    expect(within(list).getByText("AWS Certificate.pdf")).toBeInTheDocument();
    expect(within(list).getByText("Offer letter.docx")).toBeInTheDocument();
    expect(await screen.findByText("30.0 MB of 100.0 MB used")).toBeInTheDocument();
    expect(screen.getByRole("meter", { name: "Storage used" })).toHaveAttribute("aria-valuenow", "30");

    // DOCX can't be previewed, only downloaded.
    expect(screen.queryByRole("button", { name: "Preview Offer letter.docx" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Download Offer letter.docx" })).toHaveAttribute("href", "/api/documents/d2/download");

    await userEvent.click(screen.getByRole("button", { name: "Preview AWS Certificate.pdf" }));
    const dialog = screen.getByRole("dialog", { name: "AWS Certificate.pdf" });
    const frame = within(dialog).getByTitle("Preview of AWS Certificate.pdf");
    expect(frame).toHaveAttribute("src", "/api/documents/d1/preview");
    expect(frame).toHaveAttribute("sandbox", "allow-same-origin");
    expect(within(dialog).getByRole("button", { name: "Close" })).toHaveFocus();

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    // Category chip filters via the API.
    await userEvent.click(screen.getByRole("button", { name: "ID proof" }));
    expect(screen.getByRole("button", { name: "ID proof" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(within(screen.getByRole("list", { name: "Your documents" })).queryByText("AWS Certificate.pdf")).not.toBeInTheDocument());
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes("category=id-proof"))).toBe(true);

    // Images preview as <img>.
    await userEvent.click(screen.getByRole("button", { name: "Preview Aadhaar.png" }));
    expect(within(screen.getByRole("dialog")).getByRole("img", { name: "Aadhaar.png" })).toHaveAttribute("src", "/api/documents/d3/preview");
  });

  it("DocumentsPanel renders a compact list with no props", async () => {
    mockApi();
    renderWithProviders(<DocumentsPanel />);
    expect(await screen.findByText("Aadhaar.png")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Manage documents/ })).toHaveAttribute("href", "/documents");
  });
});
