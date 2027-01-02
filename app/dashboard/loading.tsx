import { PageLoader } from "@/components/ui/page-loader";

export default function DashboardLoading() {
  return (
    <div className="page-container">
      <PageLoader />
      <div className="skeleton h-16 sm:h-20 rounded-2xl mb-4" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="skeleton h-14 sm:h-16 rounded-xl" />
        ))}
      </div>
      <div className="skeleton h-36 sm:h-48 rounded-2xl" />
    </div>
  );
}
