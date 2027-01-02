import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import App from "./App";

it.each([
  { button: "Top Left", position: "top", placement: "left", text: "Top Left" },
  { button: "Top Center", position: "top", placement: "center", text: "Top Center" },
  { button: "Top Right", position: "top", placement: "right", text: "Top Right" },
  { button: "Center Left", position: "center", placement: "left", text: "Center Left" },
  { button: "Centered", position: "center", placement: "center", text: "Center Toast" },
  { button: "Center Right", position: "center", placement: "right", text: "Center Right" },
  { button: "Bottom Left", position: "bottom", placement: "left", text: "Bottom Left" },
  { button: "Bottom Center", position: "bottom", placement: "center", text: "Bottom Center" },
  { button: "Bottom Right", position: "bottom", placement: "right", text: "Bottom Right" },
])(
  "the $button button shows a $position-$placement toast saying $text",
  async ({ button, position, placement, text }) => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: button }));

    const region = await screen.findByRole("region", {
      name: "1 notification available",
    });
    expect(region).toHaveAttribute("data-position", position);
    expect(region).toHaveAttribute("data-placement", placement);
    expect(within(region).getByText(text)).toBeInTheDocument();
  }
);
