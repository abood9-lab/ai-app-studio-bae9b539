export function UserAvatar({
  name,
  photoUrl,
  className = "size-14 rounded-2xl",
}: {
  name: string;
  photoUrl: string;
  className?: string;
}) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "U";

  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden border border-border bg-primary/12 text-lg font-bold text-primary ${className}`}>
      {photoUrl ? (
        <img src={photoUrl} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}
