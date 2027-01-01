import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ToastContainer } from "./container";
import type { Actions } from "./types";
import { useToast } from "./use-toast";

/** The container, and the actions a component gets from `useToast`. */
function renderToasts() {
  let actions!: Actions;
  function Caller() {
    actions = useToast();
    return null;
  }
  render(
    <>
      <Caller />
      <ToastContainer />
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
