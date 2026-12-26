import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DominoOtp } from "@/components/auth/domino-otp";

describe("DominoOtp", () => {
  it("renders 6-digit prompt and calls onComplete when 6 digits are entered", () => {
    const onComplete = vi.fn();
    render(
      <DominoOtp
        email="user@example.com"
        status="idle"
        onComplete={onComplete}
      />,
    );

    expect(screen.getByText("Enter the 6-digit code")).toBeTruthy();
    expect(screen.getByText("user@example.com")).toBeTruthy();

    const input = screen.getByLabelText("6-digit verification code");
    fireEvent.change(input, { target: { value: "482916" } });

    expect(onComplete).toHaveBeenCalledWith("482916");
  });

  it("shows Wrong code and failed code strikethrough on error", () => {
    render(
      <DominoOtp
        email="user@example.com"
        status="error"
        failedCode="482961"
        onComplete={vi.fn()}
      />,
    );

    expect(screen.getByText("Wrong code")).toBeTruthy();
    expect(screen.getByText("482 961")).toBeTruthy();
  });

  it("shows You're in on success", () => {
    render(
      <DominoOtp
        email="user@example.com"
        status="success"
        onComplete={vi.fn()}
      />,
    );

    expect(screen.getByText("You’re in")).toBeTruthy();
    expect(screen.getByText("This device is now trusted.")).toBeTruthy();
  });
});
