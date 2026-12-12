export type DocSection = { id: string; title: string; depth: number; body: string };
export type SearchDocument = {
  title: string;
  path: string;
  category: string;
  sections: DocSection[];
};

export function docHref(path: string) {
  return path ? `/docs/${path}` : "/docs";
}
