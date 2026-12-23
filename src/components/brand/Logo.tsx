/** The ResumeLah mark: a slab of layers with one pulled out of place. Decorative. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg className="rl-logo" width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <rect width="32" height="32" rx="8" fill="#2a0f24" />
      <rect x="6" y="6.5" width="17" height="4.75" fill="#f789ae" />
      <rect x="6" y="11.25" width="17" height="4.75" fill="#fdf3f7" />
      <rect x="10" y="16" width="17" height="4.75" fill="#79c76f" />
      <rect x="6" y="20.75" width="17" height="4.75" fill="#f8cf52" />
    </svg>
  );
}
