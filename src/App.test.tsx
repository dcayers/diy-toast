import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import App from "./App";

it("shows a toast where the demo's button says", async () => {
  const user = userEvent.setup();
  render(<App />);

  await user.click(screen.getByRole("button", { name: "Top Left" }));

  const region = await screen.findByRole("region", {
    name: "1 notification available",
  });
  expect(region).toHaveAttribute("data-position", "top");
  expect(region).toHaveAttribute("data-placement", "left");
  expect(within(region).getByText("Top Left")).toBeInTheDocument();
});
