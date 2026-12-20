import CustomRankingPlayer from "./player";

export default async function CustomRankingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CustomRankingPlayer key={slug} slug={slug} />;
}
