import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { Stepper } from "../components/ui";

function Example() {
  const [load, setLoad] = useState("");
  return (
    <Stepper label="Load" value={load} onValue={setLoad} step={0.25} min={0.01} unit="kg" precision={2} />
  );
}

it("keeps hundredths while stepping a comma load and allows clearing", async () => {
  render(<Example />);
  const user = userEvent.setup();
  const input = screen.getByLabelText("Load");
  await user.type(input, "72,55");
  await user.click(screen.getByLabelText("Increase Load"));
  expect(input).toHaveValue("72.8");
  await user.click(screen.getByLabelText("Decrease Load"));
  expect(input).toHaveValue("72.55");
  await user.clear(input);
  expect(input).toHaveValue("");
});
