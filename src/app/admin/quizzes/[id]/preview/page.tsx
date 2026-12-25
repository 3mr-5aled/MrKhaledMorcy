import QuizPreviewPageClient from "@/components/admin/quizzes/QuizPreviewPageClient";

export default async function AdminQuizPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <QuizPreviewPageClient quizId={id} />;
}
