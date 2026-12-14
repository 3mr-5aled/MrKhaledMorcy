import AnalyticsView from "@/components/admin/quizzes/AnalyticsView";

export default async function QuizAnalyticsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { id } = await params;
  const { tab } = await searchParams;
  return <AnalyticsView quizId={id} initialTab={tab} />;
}
