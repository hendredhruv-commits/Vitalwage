const LOGO_SRC = '/assets/aistudio/VITALWAGE_Phoenix_Shield_Logo_8ec41e28.png';

interface VitalWageLogoProps {
  size?: number;
  showWordmark?: boolean;
  inverted?: boolean;
  variant?: 'header' | 'full';
}

export function VitalWageLogo({
  size = 40,
  showWordmark = true,
  inverted = false,
  variant = 'header',
}: VitalWageLogoProps) {
  if (variant === 'full') {
    return (
      <div
        className={`inline-flex items-center justify-center rounded-xl bg-white p-2.5 border border-slate-200 dark:border-slate-700/80 ${
          inverted ? 'shadow-sm' : ''
        }`}
      >
        <img
          src={LOGO_SRC}
          alt="VITALWAGE — Save Businesses. Secure Salaries."
          referrerPolicy="no-referrer"
          style={{ height: size }}
          className="w-auto object-contain select-none"
        />
      </div>
    );
  }

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <span
        className={`inline-flex items-center justify-center rounded-lg bg-white overflow-hidden shrink-0 ${
          inverted
            ? 'px-1.5 py-0.5 ring-1 ring-white/15'
            : 'px-1.5 py-0.5 dark:ring-1 dark:ring-slate-700'
        }`}
      >
        <img
          src={LOGO_SRC}
          alt="VITALWAGE Phoenix Shield Logo"
          referrerPolicy="no-referrer"
          style={{ height: size }}
          className="w-auto object-contain"
        />
      </span>
      {showWordmark && (
        <span
          className={`font-display text-lg font-bold tracking-tight ${
            inverted ? 'text-white' : 'text-[#0B1F3A] dark:text-white'
          }`}
        >
          VITAL<span className="text-[#C89B3C] dark:text-[#E0B95A]">WAGE</span>
        </span>
      )}
    </span>
  );
}
