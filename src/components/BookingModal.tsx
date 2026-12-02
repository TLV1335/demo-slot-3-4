import { useEffect, useRef, useState } from "react";
import { getTimeSlots, validateBookingInput } from "../../shared/booking-rules";
import { createBooking, type RoomDto } from "../lib/api-client";

interface BookingModalProps {
  isOpen: boolean;
  rooms: RoomDto[];
  defaultRoomId?: string;
  defaultDate: string;
  accessToken: string | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onCreated: () => void;
}

const TIME_SLOTS = getTimeSlots();

export function BookingModal({
  isOpen,
  rooms,
  defaultRoomId,
  defaultDate,
  accessToken,
  onClose,
  onRequireAuth,
  onCreated,
}: BookingModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [roomId, setRoomId] = useState(defaultRoomId && defaultRoomId !== "all" ? defaultRoomId : "a");
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [title, setTitle] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (defaultRoomId && defaultRoomId !== "all") {
      setRoomId(defaultRoomId);
    } else if (rooms[0]?.id) {
      setRoomId(rooms[0].id);
    }
  }, [defaultRoomId, rooms]);

  useEffect(() => {
    setDate(defaultDate);
  }, [defaultDate]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      setError(null);
      if (typeof dialog.showModal === "function") {
        dialog.showModal();
      } else {
        dialog.setAttribute("open", "");
      }
    } else if (!isOpen && dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
  }, [isOpen]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!accessToken) {
      onClose();
      onRequireAuth();
      return;
    }

    const clientCheck = validateBookingInput({
      roomId,
      date,
      startTime,
      endTime,
      title,
    });

    if (!clientCheck.ok) {
      setError(clientCheck.message);
      return;
    }

    setSubmitting(true);
    try {
      await createBooking(accessToken, {
        roomId,
        date,
        startTime,
        endTime,
        title: title.trim(),
      });
      setTitle("");
      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể đặt phòng.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="booking-dialog-title"
      onClose={onClose}
      className="rb-modal"
    >
      <div className="rb-modal-head">
        <h2 id="booking-dialog-title">Đặt phòng học nhóm</h2>
        <button
          type="button"
          className="rb-modal-close"
          aria-label="Đóng hộp thoại đặt phòng"
          onClick={() => dialogRef.current?.close()}
        >
          ×
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="rb-modal-form">
        <label className="rb-form-field">
          <span>Phòng học</span>
          <select value={roomId} onChange={(e) => setRoomId(e.target.value)}>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.capacity} chỗ · {r.location})
              </option>
            ))}
          </select>
        </label>

        <label className="rb-form-field">
          <span>Ngày đặt (Asia/Ho_Chi_Minh)</span>
          <input
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <div className="rb-form-row">
          <label className="rb-form-field">
            <span>Giờ bắt đầu</span>
            <select value={startTime} onChange={(e) => setStartTime(e.target.value)}>
              {TIME_SLOTS.slice(0, -1).map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>

          <label className="rb-form-field">
            <span>Giờ kết thúc</span>
            <select value={endTime} onChange={(e) => setEndTime(e.target.value)}>
              {TIME_SLOTS.slice(1).map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="rb-form-field">
          <span>Mục đích sử dụng</span>
          <input
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Học nhóm React, Review Sprint..."
          />
        </label>

        {error && (
          <p className="rb-form-error" role="alert">
            {error}
          </p>
        )}

        <div className="rb-modal-actions">
          <button
            type="button"
            className="rb-btn rb-btn-ghost"
            onClick={() => dialogRef.current?.close()}
          >
            Đóng
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rb-btn rb-btn-navy"
          >
            {submitting ? "Đang lưu..." : "Xác nhận đặt phòng"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
