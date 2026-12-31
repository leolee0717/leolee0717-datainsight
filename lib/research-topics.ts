export const researchTopics = [
  { id: "bnef", label: "BNEF" },
  { id: "infolink", label: "Infolink" },
  { id: "sne", label: "SNE Research" },
  { id: "mobility", label: "Mobility Global" }
] as const;

export type ResearchTopic = (typeof researchTopics)[number]["id"];
export type TopicFilter = ResearchTopic | "all";

export function topicForPublisher(publisher: string): ResearchTopic | null {
  const value = publisher.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
  if (value.includes("bnef") || value.includes("bloombergnewenergyfinance") || value.includes("bloombergnef") || value.includes("彭博新能源")) return "bnef";
  if (value.includes("infolink")) return "infolink";
  if (value.includes("sneresearch") || value === "sne") return "sne";
  if (value.includes("mobilityglobal") || value.includes("spglobalmobility") || value.includes("globalmobility")) return "mobility";
  return null;
}
export function isTopicFilter(value: string | null): value is TopicFilter {
  return value === "all" || researchTopics.some(topic => topic.id === value);
}
