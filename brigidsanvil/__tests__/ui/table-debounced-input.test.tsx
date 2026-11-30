import React from "react";
import "@testing-library/jest-dom";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { DebouncedInput } from "@/components/ui/Table/debouncedinput";

describe("Table DebouncedInput", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  test("adopts an externally changed value", () => {
    const onChange = jest.fn();
    const { rerender } = render(
      <DebouncedInput
        aria-label="filter"
        value="Ari"
        onChange={onChange}
      />,
    );

    expect(screen.getByLabelText("filter")).toHaveValue("Ari");

    rerender(
      <DebouncedInput aria-label="filter" value="" onChange={onChange} />,
    );

    expect(screen.getByLabelText("filter")).toHaveValue("");
  });

  test("emits typing after the debounce delay, then follows a reset", () => {
    jest.useFakeTimers();
    const onChange = jest.fn();

    const { rerender } = render(
      <DebouncedInput
        aria-label="filter"
        value=""
        onChange={onChange}
        debounce={200}
      />,
    );

    fireEvent.change(screen.getByLabelText("filter"), {
      target: { value: "Ari" },
    });

    expect(onChange).not.toHaveBeenCalled();

    act(() => {
      jest.advanceTimersByTime(250);
    });

    expect(onChange).toHaveBeenCalledWith("Ari");

    // The parent echoes the emitted value, which must not reset the input.
    rerender(
      <DebouncedInput
        aria-label="filter"
        value="Ari"
        onChange={onChange}
        debounce={200}
      />,
    );

    expect(screen.getByLabelText("filter")).toHaveValue("Ari");

    // Clearing the column filter from the outside resets the input.
    rerender(
      <DebouncedInput
        aria-label="filter"
        value=""
        onChange={onChange}
        debounce={200}
      />,
    );

    expect(screen.getByLabelText("filter")).toHaveValue("");
  });
});
