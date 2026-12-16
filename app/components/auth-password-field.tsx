"use client";

import { useState } from "react";

export function AuthPasswordField({
  name,
  autoComplete,
}: {
  name: string;
  autoComplete: string;
}) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <div className="auth-password-field">
      <input
        id={name}
        name={name}
        type={isVisible ? "text" : "password"}
        autoComplete={autoComplete}
        required
      />
      <button
        type="button"
        aria-label={isVisible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
        aria-pressed={isVisible}
        onClick={() => setIsVisible(!isVisible)}
      >
        {isVisible ? (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M3 3l18 18M10.6 10.7a2 2 0 002.7 2.7M9.9 5.2A10.7 10.7 0 0112 5c5.4 0 9 5.2 9 7a8.8 8.8 0 01-2.1 3.2M6.2 6.2C4.1 7.6 3 10.1 3 12c0 1.8 3.6 7 9 7 1 0 2-.2 2.9-.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
            <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.7" />
          </svg>
        )}
      </button>
    </div>
  );
}
