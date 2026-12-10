import bolaIconUrl from '../assets/bola-icon.png';

interface BolaLogoProps {
  size?: 'sm' | 'md' | 'lg';
  customLogo?: string | null;
}

export function BolaLogo({ size = 'md', customLogo }: BolaLogoProps) {
  const dimClass =
    size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : size === 'lg'
      ? 'w-12 h-12 rounded-2xl'
      : 'w-11 h-11 rounded-2xl';

  return (
    <div
      className={`${dimClass} overflow-hidden shadow-md shrink-0 flex items-center justify-center`}
    >
      <img
        src={customLogo || bolaIconUrl}
        alt="BOLA Logo"
        className="w-full h-full object-cover"
      />
    </div>
  );
}
