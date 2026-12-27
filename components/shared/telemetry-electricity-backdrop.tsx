import * as React from "react";

/**
 * Minimal ambient electricity backdrop: two hairline stepped bus traces,
 * terminal node dots, subtle lightning glyphs, and slow GPU current pulses.
 * Purely decorative, pointer-events-none, and reduced-motion safe.
 */
export function TelemetryElectricityBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        fill="none"
      >
        {/* Upper-right stepped power bus trace */}
        <path
          d="M1100 0 V132 L1144 176 H1276 L1320 220 V352 H1440"
          stroke="var(--ww-elec-trace)"
          strokeWidth="1"
          strokeLinecap="square"
        />
        <path
          d="M1100 0 V132 L1144 176 H1276 L1320 220 V352 H1440"
          stroke="var(--ww-elec-pulse)"
          strokeWidth="1.25"
          strokeLinecap="round"
          className="ww-elec-pulse"
        />
        <circle cx="1144" cy="176" r="2.25" fill="var(--ww-elec-pulse)" />
        <circle cx="1276" cy="176" r="2.25" fill="var(--ww-elec-trace)" />
        <circle cx="1320" cy="352" r="2.25" fill="var(--ww-elec-pulse)" />

        {/* Subtle lightning node glyph (upper-right) */}
        <g transform="translate(1267 148)" opacity="0.55">
          <path
            d="M9 1.5L3 9.5H8L7 15.5L13 7.5H8L9 1.5Z"
            stroke="var(--ww-elec-pulse)"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
        </g>

        {/* Lower-left stepped power bus trace */}
        <path
          d="M0 616 H132 L176 660 V792 L220 836 V900"
          stroke="var(--ww-elec-trace)"
          strokeWidth="1"
          strokeLinecap="square"
        />
        <path
          d="M0 616 H132 L176 660 V792 L220 836 V900"
          stroke="var(--ww-elec-pulse)"
          strokeWidth="1.25"
          strokeLinecap="round"
          className="ww-elec-pulse-delayed"
        />
        <circle cx="132" cy="616" r="2.25" fill="var(--ww-elec-pulse)" />
        <circle cx="176" cy="792" r="2.25" fill="var(--ww-elec-trace)" />

        {/* Subtle lightning node glyph (lower-left) */}
        <g transform="translate(148 764)" opacity="0.55">
          <path
            d="M9 1.5L3 9.5H8L7 15.5L13 7.5H8L9 1.5Z"
            stroke="var(--ww-elec-pulse)"
            strokeWidth="1.15"
            strokeLinejoin="round"
          />
        </g>
      </svg>
    </div>
  );
}
