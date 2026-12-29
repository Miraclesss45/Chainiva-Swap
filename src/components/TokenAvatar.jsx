// src/components/TokenAvatar.jsx
import { useState } from "react";

/**
 * Circular token icon with a solid-color monogram fallback when the logo is
 * missing or fails to load. Tracks the failed URL so switching tokens resets
 * the fallback automatically.
 */
export default function TokenAvatar({
  symbol,
  logoUrl,
  tint,
  className = "h-7 w-7",
  textClassName = "text-[10px]",
}) {
  const [failedLogoUrl, setFailedLogoUrl] = useState(null);
  const showLogo = Boolean(logoUrl) && failedLogoUrl !== logoUrl;
  const initials = (symbol || "?").slice(0, 2).toUpperCase();

  return (
    <span
      aria-hidden="true"
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line ${className}`}
    >
      {showLogo ? (
        <img
          src={logoUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedLogoUrl(logoUrl)}
        />
      ) : (
        <span
          className={`flex h-full w-full items-center justify-center font-mono font-bold text-white ${textClassName}`}
          style={{ backgroundColor: tint || "#0B1220" }}
        >
          {initials}
        </span>
      )}
    </span>
  );
}
