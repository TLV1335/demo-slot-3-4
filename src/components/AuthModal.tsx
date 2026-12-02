import { useEffect, useRef, useState } from "react";
import { getSupabaseClient, isSupabaseConfigured } from "../lib/supabase";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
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
    setInfo(null);

    if (!isSupabaseConfigured) {
      setError("Chưa cấu hình VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.");
      return;
    }

    setSubmitting(true);
    try {
      const supabase = getSupabaseClient();
      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) throw signInError;
        onSuccess?.();
        onClose();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          onSuccess?.();
          onClose();
        } else {
          setInfo("Đăng ký thành công! Vui lòng kiểm tra email xác nhận hoặc đăng nhập.");
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đăng nhập thất bại.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby="auth-dialog-title"
      onClose={onClose}
      className="rb-modal"
    >
      <div className="rb-modal-head">
        <h2 id="auth-dialog-title">
          {mode === "signin" ? "Đăng nhập RoomBook" : "Đăng ký tài khoản"}
        </h2>
        <button
          type="button"
          className="rb-modal-close"
          aria-label="Đóng hộp thoại đăng nhập"
          onClick={() => dialogRef.current?.close()}
        >
          ×
        </button>
      </div>

      <div className="rb-auth-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          className={`rb-chip ${mode === "signin" ? "active" : ""}`}
          onClick={() => {
            setMode("signin");
            setError(null);
            setInfo(null);
          }}
        >
          Đăng nhập
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          className={`rb-chip ${mode === "signup" ? "active" : ""}`}
          onClick={() => {
            setMode("signup");
            setError(null);
            setInfo(null);
          }}
        >
          Đăng ký
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="rb-modal-form">
        <label className="rb-form-field">
          <span>Email sinh viên</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="sv1@roombook.test"
          />
        </label>

        <label className="rb-form-field">
          <span>Mật khẩu</span>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Tối thiểu 6 ký tự"
          />
        </label>

        {error && (
          <p className="rb-form-error" role="alert">
            {error}
          </p>
        )}
        {info && (
          <p className="rb-form-info" role="status">
            {info}
          </p>
        )}

        <div className="rb-modal-actions">
          <button
            type="button"
            className="rb-btn rb-btn-ghost"
            onClick={() => dialogRef.current?.close()}
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rb-btn rb-btn-navy"
          >
            {submitting
              ? "Đang xử lý..."
              : mode === "signin"
                ? "Đăng nhập"
                : "Tạo tài khoản"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
