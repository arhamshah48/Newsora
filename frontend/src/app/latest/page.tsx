import PageHeader from "@/components/pages/PageHeader";
import LatestFeed from "@/components/home/LatestFeed";

export const metadata = { title: "Latest News" };

export default function LatestPage() {
  return (
    <div>
      <PageHeader eyebrow="Every source, newest first" title="Latest News">
        Every article we collect, from every category and country. New reports appear automatically.
      </PageHeader>
      <LatestFeed title="All news" pageSize={30} />
    </div>
  );
}
