import AnswerForm from "@/components/admin/answers/AnswerForm";

export default async function EditAnswerPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <AnswerForm answerId={id} />;
}
