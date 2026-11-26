export function TableColsMerge({
  className,
  width = '1.25rem',
  height = '1.25rem',
}: {
  className?: string;
  width?: string;
  height?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      style={{ width, height }}
      viewBox="0 0 18 18"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
    >
      <rect x="2.75" y="2.75" width="12.5" height="12.5" rx="2" />
      <path d="M9 2.75V5m0 8v2.25M5.25 9h7.5" />
      <polyline points="7.25 11.25 5 9 7.25 6.75" />
      <polyline points="10.75 11.25 13 9 10.75 6.75" />
    </svg>
  );
}
