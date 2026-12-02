import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BookingModal } from "../../src/components/BookingModal";
import * as apiClient from "../../src/lib/api-client";

describe("BookingModal", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    });
  });

  it("displays API conflict error (409) without clearing form input", async () => {
    vi.spyOn(apiClient, "createBooking").mockRejectedValueOnce(
      new apiClient.ApiError(409, "Khung giờ này đã có người đặt trước."),
    );

    const futureDate = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);

    render(
      <BookingModal
        isOpen={true}
        rooms={[{ id: "a", name: "Phòng A", capacity: 6, location: "Tầng 2" }]}
        defaultRoomId="a"
        defaultDate={futureDate}
        accessToken="valid-jwt"
        onClose={vi.fn()}
        onRequireAuth={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    const titleInput = screen.getByPlaceholderText(/Học nhóm React/i);
    fireEvent.change(titleInput, { target: { value: "Họp nhóm Sprint" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đặt phòng" }));

    expect(
      await screen.findByText("Khung giờ này đã có người đặt trước."),
    ).toBeInTheDocument();
    expect((titleInput as HTMLInputElement).value).toBe("Họp nhóm Sprint");
  });
});
