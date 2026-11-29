import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PlacementRadarPanel } from "./components/PlacementRadarPanel";

const state = vi.hoisted(() => ({ userId: "owner-a", get: vi.fn() }));

vi.mock("@clerk/clerk-react", () => ({
  useAuth: () => ({ userId: state.userId, isLoaded: true, isSignedIn: true }),
}));

vi.mock("../../utils/axiosClient", () => ({ default: { get: state.get } }));

vi.mock("../flags/hooks/useFeatureFlags", () => ({
  useFeatureFlags: () => ({ isEnabled: () => true }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  state.userId = "owner-a";
});

describe("PlacementRadarPanel interactive controls", () => {
  it("shows unknown evidence, switches segmented goal tiers with deltas, toggles caveat popover, selects vertices, and renders actionable links", async () => {
    state.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          version: "v1",
          generatedAt: "2026-11-22T00:00:00Z",
          coverage: 2,
          caveat: "Practice only",
          axes: [
            {
              key: "structures",
              label: "Data structures",
              score: 81,
              evidence: ["trie: 5/100", "arrays: 88/100"],
              gap: "Lowest observed topic: trie",
            },
            {
              key: "algorithms",
              label: "Algorithms",
              score: 53,
              evidence: ["greedy: 35/100", "dp: 70/100", "bs: 60/100", "rec: 55/100", "bit: 40/100"],
              gap: "Practice dynamic programming.",
            },
            {
              key: "architecture",
              label: "System architecture",
              score: null,
              evidence: [],
              gap: "No evidence",
            },
            {
              key: "coreCs",
              label: "Core CS",
              score: null,
              evidence: [],
              gap: "No evidence",
            },
            {
              key: "behavioral",
              label: "Behavioral",
              score: null,
              evidence: [],
              gap: "No evidence",
            },
          ],
          plan: [{ day: 1, axis: "coreCs", minutes: 30, task: "Review OS" }],
          signals: {
            contestRatings: [],
            retentionPercent: null,
            reviews7d: 0,
            consistencyPercent: null,
          },
        },
      },
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    const view = render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <PlacementRadarPanel />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("Evidence and diagnosis (last seven days)")).toBeVisible();
    expect(screen.queryByText("Seven-day practice plan")).toBeNull();
    expect(screen.getAllByText("Unknown").length).toBeGreaterThanOrEqual(3);

    // Caveat starts collapsed behind accessible ? toggle
    expect(screen.queryByTestId("radar-caveat-popover")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "About practice radar methodology" }));
    expect(screen.getByTestId("radar-caveat-popover")).toHaveTextContent("Practice only");

    // Default intermediate goal = 65 -> structures 81 (+16 vs goal), algorithms 53 (-12 to goal)
    expect(screen.getByTestId("radar-delta-structures")).toHaveTextContent("+16 vs goal");
    expect(screen.getByTestId("radar-delta-algorithms")).toHaveTextContent("-12 to goal");

    // Segmented tier pill switches target polygon and deltas dynamically
    fireEvent.click(screen.getByRole("button", { name: "Advanced · 85" }));
    expect(screen.getByText("Advanced goal (85) (dashed)")).toBeVisible();
    expect(screen.getByTestId("radar-delta-structures")).toHaveTextContent("-4 to goal");
    expect(screen.getByTestId("radar-delta-algorithms")).toHaveTextContent("-32 to goal");

    // Clicking vertex 1 (algorithms) highlights its row and auto-expands all 5 topic chips
    const points = screen.getAllByTestId("spider-point");
    fireEvent.click(points[1]!);
    expect(screen.getByTestId("radar-axis-row-algorithms")).toHaveClass("bg-indigo-50/75");
    expect(screen.getByRole("link", { name: "bit: 40/100" })).toBeInTheDocument();

    // Weak vs strong clickable DSA evidence chips & axis CTAs
    expect(screen.getByRole("link", { name: "trie: 5/100" })).toHaveAttribute(
      "href",
      "/readiness/dsa?topic=trie",
    );
    expect(screen.getByRole("link", { name: "arrays: 88/100" })).toHaveAttribute(
      "href",
      "/readiness/dsa?topic=arrays",
    );
    expect(screen.getByRole("link", { name: /Start System Design/i })).toHaveAttribute(
      "href",
      "/readiness/concepts/system-design",
    );
    expect(screen.getByRole("link", { name: /Start Core CS/i })).toHaveAttribute(
      "href",
      "/readiness/concepts",
    );
    expect(screen.getByRole("link", { name: /Practice Interview/i })).toHaveAttribute(
      "href",
      "/interview",
    );
    expect(screen.getByRole("link", { name: /Start reviews/i })).toHaveAttribute(
      "href",
      "/dsa/revision",
    );

    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    fireEvent.click(screen.getByRole("button", { name: "Print / Save PDF" }));
    expect(print).toHaveBeenCalledOnce();
    expect(client.getQueryData(["placementRadar", "owner-a"])).toBeDefined();

    state.userId = "owner-b";
    view.rerender(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <PlacementRadarPanel />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByText("Evidence and diagnosis (last seven days)");
    expect(state.get).toHaveBeenCalledTimes(2);
    client.clear();
  });
});
