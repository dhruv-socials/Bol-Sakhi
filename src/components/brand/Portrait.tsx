import { cn } from "@/components/ui/cn";

/**
 * Hand-drawn portrait for a beneficiary, chosen by category (child, or one of three
 * women for pregnant / lactating mothers, stable per name). Decorative: the name is
 * always shown beside it. These are illustrations, not photos of real people.
 */
function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function portraitSrc(category: string | undefined, name: string) {
  if (category === "child") return "/art/portrait-1.webp";
  return `/art/portrait-${2 + (hash(name) % 3)}.webp`;
}

export function Portrait({ category, name, size = 44, className }: { category?: string; name: string; size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny local webp, no optimisation needed
    <img
      src={portraitSrc(category, name)}
      alt=""
      aria-hidden
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={cn("shrink-0 rounded-full border border-line bg-surface-sunk object-cover", className)}
      style={{ width: size, height: size }}
    />
  );
}
