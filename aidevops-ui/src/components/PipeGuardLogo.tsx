interface PipeGuardLogoProps {
  className?: string;
}

export function PipeGuardLogo({ className = 'w-8 h-8' }: PipeGuardLogoProps) {
  return (
    <div
      className={`rounded-lg flex items-center justify-center bg-[#18181B] border border-[#27272A] shrink-0 ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-5 h-5"
      >
        <polygon
          points="32,7 53,19.5 53,44.5 32,57 11,44.5 11,19.5"
          stroke="#A1A1AA"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <g stroke="#71717A" strokeWidth="1.8" strokeLinecap="round">
          <line x1="32" y1="32" x2="32" y2="7" />
          <line x1="32" y1="32" x2="53" y2="19.5" />
          <line x1="32" y1="32" x2="53" y2="44.5" />
          <line x1="32" y1="32" x2="32" y2="57" />
          <line x1="32" y1="32" x2="11" y2="44.5" />
          <line x1="32" y1="32" x2="11" y2="19.5" />
          <line x1="32" y1="7" x2="53" y2="44.5" />
          <line x1="32" y1="7" x2="11" y2="44.5" />
          <line x1="32" y1="57" x2="53" y2="19.5" />
          <line x1="32" y1="57" x2="11" y2="19.5" />
          <line x1="11" y1="19.5" x2="53" y2="19.5" />
          <line x1="11" y1="44.5" x2="53" y2="44.5" />
        </g>
        <circle cx="32" cy="7" r="3.4" fill="#E4E4E7" />
        <circle cx="53" cy="19.5" r="3.4" fill="#A1A1AA" />
        <circle cx="53" cy="44.5" r="3.4" fill="#A1A1AA" />
        <circle cx="32" cy="57" r="3.4" fill="#E4E4E7" />
        <circle cx="11" cy="44.5" r="3.4" fill="#A1A1AA" />
        <circle cx="11" cy="19.5" r="3.4" fill="#A1A1AA" />
        <circle cx="32" cy="19.5" r="2.6" fill="#D4D4D8" />
        <circle cx="21.5" cy="38" r="2.6" fill="#D4D4D8" />
        <circle cx="42.5" cy="38" r="2.6" fill="#D4D4D8" />
        <circle cx="32" cy="32" r="4" fill="#FAFAFA" stroke="#27272A" strokeWidth="1.6" />
      </svg>
    </div>
  );
}