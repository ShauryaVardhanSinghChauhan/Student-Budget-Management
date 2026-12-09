export function BackgroundPattern() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 md:left-64 z-0 overflow-hidden select-none"
    >
      {/* Subtle corner atmospheric washes (Cream/Greyish in Bright Mode, Deep Black/Crimson in Dark Mode) */}
      <div className="absolute -top-32 -right-32 h-[34rem] w-[34rem] rounded-full bg-zinc-300/35 dark:bg-red-900/18 blur-3xl" />
      <div className="absolute -bottom-36 -left-24 h-[30rem] w-[30rem] rounded-full bg-[#E6DEC8]/60 dark:bg-red-950/25 blur-3xl" />

      {/* Architectural Ledger Grid + Precision Dot Matrix */}
      <svg
        className="absolute inset-0 h-full w-full text-zinc-500/20 dark:text-red-500/18"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="budget-ledger-grid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="currentColor"
              strokeWidth="0.75"
              strokeOpacity="0.42"
            />
            <circle cx="0" cy="0" r="1.35" fill="currentColor" fillOpacity="0.65" />
          </pattern>

          <pattern
            id="budget-diagonal-weave"
            width="24"
            height="24"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="24"
              stroke="currentColor"
              strokeWidth="0.6"
              strokeOpacity="0.22"
            />
          </pattern>
        </defs>

        <rect width="100%" height="100%" fill="url(#budget-ledger-grid)" />
      </svg>

      {/* Top-Right Geometric Vault Rings & Drafting Arcs */}
      <svg
        viewBox="0 0 520 520"
        className="absolute -top-24 -right-24 h-[28rem] w-[28rem] sm:h-[34rem] sm:w-[34rem] text-zinc-600/25 dark:text-red-500/28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="340" cy="180" r="210" stroke="currentColor" strokeWidth="1.2" strokeDasharray="6 8" />
        <circle cx="340" cy="180" r="165" stroke="currentColor" strokeWidth="1" />
        <circle cx="340" cy="180" r="118" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 6" />
        <circle cx="340" cy="180" r="72" stroke="currentColor" strokeWidth="0.9" />
        <path d="M100 180 H500 M340 0 V400" stroke="currentColor" strokeWidth="0.75" strokeOpacity="0.55" />
        <path d="M170 350 L490 30" stroke="currentColor" strokeWidth="0.85" strokeOpacity="0.5" />
        {/* Stylized geometric diamond facets */}
        <polygon
          points="340,126 394,180 340,234 286,180"
          stroke="currentColor"
          strokeWidth="1.1"
          fill="currentColor"
          fillOpacity="0.05"
        />
        <circle cx="195" cy="325" r="5" fill="currentColor" fillOpacity="0.55" />
        <circle cx="430" cy="90" r="4" fill="currentColor" fillOpacity="0.55" />
      </svg>

      {/* Bottom-Left Architectural Envelope & Coin Geometry */}
      <svg
        viewBox="0 0 460 460"
        className="absolute -bottom-24 -left-16 h-[24rem] w-[24rem] sm:h-[30rem] sm:w-[30rem] text-zinc-600/22 dark:text-red-500/25"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="150" cy="310" r="185" stroke="currentColor" strokeWidth="1.1" />
        <circle cx="150" cy="310" r="138" stroke="currentColor" strokeWidth="1" strokeDasharray="8 6" />
        <circle cx="150" cy="310" r="92" stroke="currentColor" strokeWidth="0.9" />
        {/* Stylized geometric envelope & corner accents */}
        <rect
          x="86"
          y="264"
          width="128"
          height="92"
          rx="12"
          stroke="currentColor"
          strokeWidth="1.2"
          fill="currentColor"
          fillOpacity="0.04"
        />
        <path d="M88 272 L150 318 L212 272" stroke="currentColor" strokeWidth="1.2" />
        <path d="M30 410 L350 90" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.5" />
        <circle cx="290" cy="150" r="24" stroke="currentColor" strokeWidth="1.1" strokeDasharray="4 4" />
        <circle cx="290" cy="150" r="10" stroke="currentColor" strokeWidth="1" />
      </svg>

      {/* Subtle Diagonal Band Accent across Mid-Right */}
      <svg
        className="hidden lg:block absolute right-10 top-1/2 -translate-y-1/2 h-72 w-40 text-zinc-500/22 dark:text-red-500/22"
        viewBox="0 0 160 280"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect x="20" y="20" width="120" height="240" rx="20" fill="url(#budget-diagonal-weave)" stroke="currentColor" strokeWidth="0.8" strokeOpacity="0.4" />
        <circle cx="80" cy="60" r="14" stroke="currentColor" strokeWidth="1" />
        <circle cx="80" cy="220" r="14" stroke="currentColor" strokeWidth="1" />
      </svg>
    </div>
  );
}
