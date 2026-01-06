// Logo Concept 3: Forward Arrow/Chevron with Circle
export default function Logo3({ className = "w-8 h-8", color = "text-blue-600" }: { className?: string; color?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${color}`}
    >
      {/* Circle background */}
      <circle
        cx="20"
        cy="20"
        r="18"
        stroke="currentColor"
        strokeWidth="2"
      />
      {/* Forward chevron/arrow */}
      <path
        d="M16 14L24 20L16 26"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

