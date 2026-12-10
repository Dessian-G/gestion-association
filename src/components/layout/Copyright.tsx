export function Copyright({ className = '' }: { className?: string }) {
  return (
    <p className={`text-xs text-gray-400 ${className}`}>
      © {new Date().getFullYear()} Maxime Guiro
    </p>
  )
}
