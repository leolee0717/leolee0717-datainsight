export const researchTopics = [
  { id: "bnef", label: "BNEF" },
  { id: "infolink", label: "Infolink" },
  { id: "sne", label: "SNE Research" },
  { id: "mobility", label: "Mobility Global" }
] as const;

export type ResearchTopic = (typeof researchTopics)[number]["id"];
export type TopicFilter = ResearchTopic | "all" | "internal" | "external";

export function topicForPublisher(publisher: string): ResearchTopic | null {
  const value = publisher.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, "");
  if (value.includes("bnef") || value.includes("bloombergnewenergyfinance") || value.includes("bloombergnef") || value.includes("彭博新能源")) return "bnef";
  if (value.includes("infolink")) return "infolink";
  if (value.includes("sneresearch") || value === "sne") return "sne";
  if (value.includes("mobilityglobal") || value.includes("spglobalmobility") || value.includes("globalmobility")) return "mobility";
  return null;
}
export function isTopicFilter(value: string | null): value is TopicFilter {
  return value === "all" || value === "internal" || value === "external" || researchTopics.some(topic => topic.id === value);
}

export const internalPublisher = "行研部门";
export function matchesTopic(publisher: string, topic: TopicFilter) {
  return topic === "all" || (topic === "internal" ? publisher === internalPublisher : topic === "external" ? publisher !== internalPublisher : topicForPublisher(publisher) === topic);
}
export function topicLabel(topic: TopicFilter) { return topic === "all" ? "全部报告" : topic === "internal" ? "行研部门报告" : topic === "external" ? "三方机构报告" : researchTopics.find(t => t.id === topic)?.label || ""; }
