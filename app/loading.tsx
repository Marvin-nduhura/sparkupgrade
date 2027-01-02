import { PageLoader } from "@/components/ui/page-loader";

export default function Loading() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center bg-background">
      <PageLoader />
    </div>
  );
}
