// Logo Concept 6: Text-Based with Typography Focus
export default function Logo6({ className = "text-2xl" }: { className?: string }) {
  return (
    <span className={`font-semibold tracking-tight text-slate-900 ${className}`}>
      PRELUDE
    </span>
  );
}

// Alternative version with underline accent
export function Logo6WithAccent({ className = "text-2xl" }: { className?: string }) {
  return (
    <div className={`font-semibold tracking-tight ${className}`}>
      <span className="text-slate-900">Prelude</span>
      <div className="h-0.5 w-12 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full mt-1" />
    </div>
  );
}

// Alternative version with subtle background
export function Logo6WithBackground({ className = "text-xl" }: { className?: string }) {
  return (
    <div className={`inline-flex items-center px-4 py-2 rounded-2xl bg-gradient-to-br from-blue-50 to-blue-100/50 ${className}`}>
      <span className="font-bold text-blue-700 tracking-tight">Prelude</span>
    </div>
  );
}

