import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";
import { ToastContainer } from "./container";
import useToastStore from "./store";
import type { Actions } from "./types";
import { useToast } from "./use-toast";

/** The container, and the actions a component gets from `useToast`. */
function renderToasts(container: ComponentProps<typeof ToastContainer> = {}) {
  let actions!: Actions;
  function Caller() {
    actions = useToast();
    return null;
  }
  render(
    <>
      <Caller />
      <ToastContainer {...container} />
    </>
  );
  return {
    add: (toast: Parameters<Actions["addNotification"]>[0]) =>
      act(() => actions.addNotification(toast)),
  };
}

const expectToClose = (text: string) =>
  waitFor(() => expect(screen.queryByText(text)).not.toBeInTheDocument(), {
    timeout: 3000,
  });

/** Watches the toast for `ms` and fails if it goes away in that time. */
const expectToStay = async (text: string, ms: number) => {
  const left = await waitFor(
    () => expect(screen.queryByText(text)).not.toBeInTheDocument(),
    { timeout: ms }
  ).then(
    () => true,
    () => false
  );
  expect(left, `"${text}" closed within ${ms} ms`).toBe(false);
};

describe("showing a toast", () => {
  it("shows its text", () => {
    const { add } = renderToasts();

    add({ content: "Saved", position: "top-right" });

    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("shows a title above text content", () => {
    const { add } = renderToasts();

    add({ title: "Profile", content: "Saved", position: "top-right" });

    expect(screen.getByRole("heading", { name: "Profile" })).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
  });

  it("renders a component as content", () => {
    const { add } = renderToasts();
    const Undo = () => <button type="button">Undo</button>;

    add({ content: Undo, position: "top-right" });

    expect(screen.getByRole("button", { name: "Undo" })).toBeInTheDocument();
  });
});

describe("placing toasts", () => {
  it("keeps toasts in the same position together, newest first", () => {
    const { add } = renderToasts();

    add({ content: "First", position: "top-right" });
    add({ content: "Second", position: "top-right" });

    const region = screen.getByRole("region", {
      name: "2 notifications available",
    });
    const shown = within(region).getAllByText(/First|Second/);
    expect(shown.map((el) => el.textContent)).toEqual(["Second", "First"]);
  });

  it("gives each position its own region", () => {
    const { add } = renderToasts();

    add({ content: "Here", position: "top-left" });
    add({ content: "There", position: "bottom-center" });

    const regions = screen.getAllByRole("region", {
      name: "1 notification available",
    });
    expect(
      regions.map((el) => [el.dataset.position, el.dataset.placement])
    ).toEqual([
      ["top", "left"],
      ["bottom", "center"],
    ]);
  });

  it.each([
    ["an unknown position", "middle-nowhere"],
    ["a half position", "top"],
    ["no position", undefined],
  ])("shows a toast with %s at the top right", (_, position) => {
    const { add } = renderToasts();

    add({
      content: "Lost",
      position: position as Parameters<Actions["addNotification"]>[0]["position"],
    });

    const toast = screen.getByRole("alert");
    expect(toast).toHaveTextContent("Lost");
    expect([toast.dataset.position, toast.dataset.placement]).toEqual([
      "top",
      "right",
    ]);
    const region = screen.getByRole("region");
    expect([region.dataset.position, region.dataset.placement]).toEqual([
      "top",
      "right",
    ]);
  });

  it("keeps a toast with an unknown position with the top-right ones", () => {
    const { add } = renderToasts();

    add({ content: "Known", position: "top-right" });
    add({
      content: "Unknown",
      position: "sideways" as Parameters<
        Actions["addNotification"]
      >[0]["position"],
    });

    expect(
      screen.getAllByRole("region", { name: "2 notifications available" })
    ).toHaveLength(1);
  });
});

describe("limiting how many toasts show", () => {
  const addMany = (
    add: ReturnType<typeof renderToasts>["add"],
    count: number
  ) => {
    for (let n = 1; n <= count; n++) {
      add({ content: `Toast ${n}`, position: "top-right", halted: true });
    }
  };
  const shownToasts = () =>
    screen.queryAllByText(/^Toast \d+$/).map((el) => el.textContent);

  it("shows at most five toasts per position by default", () => {
    const { add } = renderToasts();

    addMany(add, 8);

    expect(shownToasts()).toEqual([
      "Toast 5",
      "Toast 4",
      "Toast 3",
      "Toast 2",
      "Toast 1",
    ]);
  });

  it("takes a different limit", () => {
    const { add } = renderToasts({ maxVisible: 2 });

    addMany(add, 8);

    expect(shownToasts()).toHaveLength(2);
  });

  it("counts each position on its own", () => {
    const { add } = renderToasts({ maxVisible: 1 });

    add({ content: "Top", position: "top-right", halted: true });
    add({ content: "Top waits", position: "top-right", halted: true });
    add({ content: "Bottom", position: "bottom-left", halted: true });

    expect(screen.getByText("Top")).toBeInTheDocument();
    expect(screen.getByText("Bottom")).toBeInTheDocument();
    expect(screen.queryByText("Top waits")).not.toBeInTheDocument();
  });

  it("shows a waiting toast once an earlier one closes", async () => {
    const user = userEvent.setup();
    const { add } = renderToasts({ maxVisible: 2 });
    addMany(add, 3);

    // The oldest shown toast is last, since the newest is drawn first.
    const buttons = screen.getAllByRole("button", {
      name: "Close notification",
    });
    await user.click(buttons[buttons.length - 1]);

    await expectToClose("Toast 1");
    expect(shownToasts()).toEqual(["Toast 3", "Toast 2"]);
  });

  it("starts a waiting toast's timer only once it shows", async () => {
    const { add } = renderToasts({ maxVisible: 1 });
    add({ content: "Blocker", position: "top-right", halted: true });
    add({ content: "Queued", position: "top-right", duration: 300 });

    // Longer than the queued toast's duration: it must not have used it up.
    await expectToStay("Blocker", 600);
    act(() => {
      const { notifications, removeNotification } = useToastStore.getState();
      removeNotification(notifications[0].id);
    });

    expect(await screen.findByText("Queued")).toBeInTheDocument();
    await expectToStay("Queued", 150);
    await expectToClose("Queued");
  });

  it("says in the region's label how many toasts are waiting", () => {
    const { add } = renderToasts({ maxVisible: 2 });

    addMany(add, 4);

    expect(
      screen.getByRole("region", { name: "2 of 4 notifications shown" })
    ).toBeInTheDocument();
  });

  it("falls back to the default limit when given one that isn't a number", () => {
    const { add } = renderToasts({ maxVisible: Number.NaN });

    addMany(add, 8);

    expect(shownToasts()).toHaveLength(5);
  });

  it("keeps the region inside the viewport and lets it scroll", () => {
    const { add } = renderToasts();

    add({ content: "Tall", position: "top-right" });

    const region = screen.getByRole("region");
    expect(region).toHaveClass("overflow-y-auto");
    expect(region.className).toContain(
      "max-h-[calc(100dvh-var(--toast-top)-var(--toast-bottom))]"
    );
  });
});

describe("closing a toast", () => {
  it("closes only the toast whose close button is pressed", async () => {
    const user = userEvent.setup();
    const { add } = renderToasts();
    add({ content: "Stays", position: "top-right" });
    add({ content: "Goes", position: "top-right" });

    const [newest] = screen.getAllByRole("button", {
      name: "Close notification",
    });
    await user.click(newest);

    await expectToClose("Goes");
    expect(screen.getByText("Stays")).toBeInTheDocument();
  });

  it("closes by itself when its time is up", async () => {
    const { add } = renderToasts();

    add({ content: "Brief", position: "top-right", duration: 600 });

    await expectToStay("Brief", 400);
    await expectToClose("Brief");
  });

  it("stays while the pointer is over it, and closes after the pointer leaves", async () => {
    const user = userEvent.setup();
    const { add } = renderToasts();
    add({ content: "Read me", position: "top-right", duration: 300 });

    await user.hover(screen.getByText("Read me"));
    await expectToStay("Read me", 1000);

    await user.unhover(screen.getByText("Read me"));
    await expectToClose("Read me");
  });

  it("never closes a halted toast by itself", async () => {
    const { add } = renderToasts();

    add({
      content: "Waiting",
      position: "top-right",
      duration: 100,
      halted: true,
    });

    await expectToStay("Waiting", 1000);
  });
});
