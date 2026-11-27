export function Bow({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 150 110" aria-hidden="true">
      <path d="M75 52C52 20 18 14 22 40c3 20 33 18 53 12z" fill="#e8b931" />
      <path d="M75 52c23-32 57-38 53-12-3 20-33 18-53 12z" fill="#e8b931" />
      <path d="M75 52C60 36 38 30 36 40c-1 8 22 12 39 12z" fill="#c99a17" />
      <path d="M75 52c15-16 37-22 39-12 1 8-22 12-39 12z" fill="#c99a17" />
      <path d="M70 56 50 104l12-6 8 12 10-50zM80 56l20 48-12-6-8 12-10-50z" fill="#d6a823" />
      <circle cx="75" cy="53" r="9" fill="#f3cc52" />
    </svg>
  );
}
