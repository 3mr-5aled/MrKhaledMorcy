import QuizBuilder from "@/components/admin/quizzes/QuizBuilder";

export default async function EditQuizPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <QuizBuilder quizId={id} />;
}
