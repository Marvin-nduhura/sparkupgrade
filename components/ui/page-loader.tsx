import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-5 w-5 shrink-0 rounded-full border-2 border-primary/25 border-t-primary animate-spin",
        className
      )}
      aria-hidden
    />
  );
}

export function PageLoader({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center py-8 sm:py-10", className)} role="status" aria-label="Loading">
      <img
        src="/icons/icon-192x192.png"
        alt=""
        width={36}
        height={36}
        className="w-9 h-9 rounded-xl shadow-sm"
      />
      <div className="mt-3 h-1 w-14 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 rounded-full bg-primary animate-[bs-loader_0.9s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}

export function BrandMark({ className, size = 40 }: { className?: string; size?: number }) {
  return (
    <img
      src="/icons/icon-192x192.png"
      alt="BuildSpark"
      width={size}
      height={size}
      className={cn("rounded-xl shadow-sm shrink-0", className)}
      style={{ width: size, height: size }}
    />
  );
}
