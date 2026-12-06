import { useId } from "react";

export interface BrandLogoProps {
  /** "full": full Perry Matilda wordmark + tagline; "light": high-contrast version for dark footers; "mark": compact stacked monogram for small badges */
  variant?: "full" | "light" | "mark";
  /** Renders a deeply shaded directional treatment for loading/buffering states */
  shaded?: boolean;
  className?: string;
  label?: string;
}

export function BrandLogo({
  variant = "full",
  shaded = false,
  className = "h-12 w-auto",
  label = "Perry Matilda — beautiful homes. beautiful lives",
}: BrandLogoProps) {
  const uid = useId().replace(/:/g, "");
  const wordGradId = `pm-word-${uid}`;
  const shadeGradId = `pm-shade-${uid}`;
  const shadowFilterId = `pm-shadow-${uid}`;

  if (variant === "mark") {
    return (
      <svg
        viewBox="0 0 112 112"
        fill="none"
        role="img"
        aria-label={label}
        className={className}
      >
        <defs>
          <linearGradient id={wordGradId} x1="12%" y1="8%" x2="88%" y2="92%">
            {shaded ? (
              <>
                <stop offset="0%" stopColor="#137A6B" />
                <stop offset="55%" stopColor="#0C594E" />
                <stop offset="100%" stopColor="#073831" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#00C4A7" />
                <stop offset="52%" stopColor="#00A68D" />
                <stop offset="100%" stopColor="#008571" />
              </>
            )}
          </linearGradient>
          <radialGradient id={shadeGradId} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(15, 23, 42, 0)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0.28)" />
          </radialGradient>
          <filter id={shadowFilterId} x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow
              dx="0"
              dy="2"
              stdDeviation={shaded ? "2.8" : "1.4"}
              floodColor="#062E28"
              floodOpacity={shaded ? "0.42" : "0.14"}
            />
          </filter>
        </defs>

        <g filter={`url(#${shadowFilterId})`} fill={`url(#${wordGradId})`}>
          <text
            x="24"
            y="53"
            fontFamily="'Plus Jakarta Sans', 'Nunito Sans', system-ui, sans-serif"
            fontSize="50"
            fontWeight="800"
            letterSpacing="-2.5"
          >
            perry
          </text>
          <text
            x="16"
            y="90"
            fontFamily="'Plus Jakarta Sans', 'Nunito Sans', system-ui, sans-serif"
            fontSize="36"
            fontWeight="800"
            letterSpacing="-1.8"
          >
            matilda.
          </text>
        </g>

        {shaded && (
          <circle cx="56" cy="56" r="54" fill={`url(#${shadeGradId})`} pointerEvents="none" />
        )}
      </svg>
    );
  }

  const isLightOnDark = variant === "light" && !shaded;
  const taglineColor = shaded
    ? "#183D38"
    : isLightOnDark
    ? "#E2E8F0"
    : "#1B5E54";
  const regColor = shaded
    ? "#0B4D44"
    : isLightOnDark
    ? "#5EEAD4"
    : "#009982";

  return (
    <svg
      viewBox="0 0 368 148"
      fill="none"
      role="img"
      aria-label={label}
      className={className}
    >
      <defs>
        <linearGradient id={wordGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          {shaded ? (
            <>
              <stop offset="0%" stopColor="#147D6E" />
              <stop offset="52%" stopColor="#0C594E" />
              <stop offset="100%" stopColor="#063730" />
            </>
          ) : isLightOnDark ? (
            <>
              <stop offset="0%" stopColor="#5EEAD4" />
              <stop offset="55%" stopColor="#2DD4BF" />
              <stop offset="100%" stopColor="#0D9488" />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#00C4A7" />
              <stop offset="55%" stopColor="#00A68D" />
              <stop offset="100%" stopColor="#008773" />
            </>
          )}
        </linearGradient>

        <linearGradient id={shadeGradId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#0F172A" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#0F172A" stopOpacity="0.26" />
        </linearGradient>

        <filter id={shadowFilterId} x="-8%" y="-8%" width="116%" height="122%">
          <feDropShadow
            dx="0"
            dy={shaded ? "2.5" : "1.2"}
            stdDeviation={shaded ? "2.6" : "0.9"}
            floodColor="#052E28"
            floodOpacity={shaded ? "0.35" : "0.10"}
          />
        </filter>
      </defs>

      {/* Stacked rounded geometric wordmark: perry / matilda.® */}
      <g filter={`url(#${shadowFilterId})`} fill={`url(#${wordGradId})`}>
        <text
          x="10"
          y="54"
          fontFamily="'Plus Jakarta Sans', 'Nunito Sans', system-ui, sans-serif"
          fontSize="60"
          fontWeight="800"
          letterSpacing="-2.8"
        >
          perry
        </text>
        <text
          x="10"
          y="102"
          fontFamily="'Plus Jakarta Sans', 'Nunito Sans', system-ui, sans-serif"
          fontSize="58"
          fontWeight="800"
          letterSpacing="-2.5"
        >
          matilda.
        </text>
      </g>

      {/* Registered mark ® beside baseline */}
      <text
        x="246"
        y="101"
        fill={regColor}
        fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
        fontSize="14"
        fontWeight="700"
      >
        ®
      </text>

      {/* Tagline beneath wordmark */}
      <text
        x="12"
        y="136"
        fill={taglineColor}
        fontFamily="'Plus Jakarta Sans', 'Nunito Sans', system-ui, sans-serif"
        fontSize="21.5"
        fontWeight={shaded ? "600" : "500"}
        letterSpacing="-0.35"
      >
        beautiful homes. beautiful lives
      </text>

      {shaded && (
        <rect
          x="0"
          y="0"
          width="368"
          height="148"
          rx="16"
          fill={`url(#${shadeGradId})`}
          opacity="0.32"
          pointerEvents="none"
        />
      )}
    </svg>
  );
}

export default BrandLogo;
