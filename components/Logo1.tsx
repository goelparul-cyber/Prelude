// Logo Concept 1: Musical Prelude (Musical Note/Clef)
export default function Logo1({ className = "w-8 h-8", color = "text-blue-600" }: { className?: string; color?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${className} ${color}`}
    >
      {/* Stylized musical note - simplified and cleaner */}
      <path
        d="M20 10C20 9.44772 20.4477 9 21 9C21.5523 9 22 9.44772 22 10V18C22 20.2091 20.2091 22 18 22C15.7909 22 14 20.2091 14 18C14 15.7909 15.7909 14 18 14C18.3506 14 18.6872 14.0186 19 14.0543V10C19 9.44772 19.4477 9 20 9C20.5523 9 21 9.44772 21 10V26H24C24.5523 26 25 26.4477 25 27C25 27.5523 24.5523 28 24 28H20C19.4477 28 19 27.5523 19 27V24.5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Note head */}
      <ellipse
        cx="18"
        cy="18"
        rx="4"
        ry="3.5"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="none"
      />
    </svg>
  );
}
