import GithubSlugger from "github-slugger";

function text(node) {
  return node.value ?? node.children?.map(text).join(node.type === "root" || node.type === "list" ? " " : "") ?? node.alt ?? "";
}

// Export an index alongside the compiled MDX so headings, search, and rendered pages share one source.
export default function remarkDocsIndex() {
  return (tree) => {
    const slugger = new GithubSlugger();
    const sections = [{ id: "", title: "", depth: 0, body: "" }];
    let section = sections[0];

    for (const node of tree.children) {
      if (node.type === "heading" && (node.depth === 2 || node.depth === 3)) {
        const title = text(node);
        const id = slugger.slug(title);
        node.data = { ...node.data, hProperties: { ...node.data?.hProperties, id } };
        section = { id, title, depth: node.depth, body: "" };
        sections.push(section);
      } else if (node.type !== "mdxjsEsm") {
        const value = text(node).replace(/\s+/g, " ").trim();
        if (value) section.body += `${section.body ? " " : ""}${value}`;
      }
    }

    const value = JSON.stringify(sections);
    const declaration = `export const docsIndex = ${JSON.stringify(value)};`;
    tree.children.unshift({
      type: "mdxjsEsm",
      value: declaration,
      data: {
        estree: {
          type: "Program",
          sourceType: "module",
          body: [{
            type: "ExportNamedDeclaration",
            declaration: {
              type: "VariableDeclaration",
              kind: "const",
              declarations: [{
                type: "VariableDeclarator",
                id: { type: "Identifier", name: "docsIndex" },
                init: { type: "Literal", value },
              }],
            },
            specifiers: [],
            source: null,
          }],
        },
      },
    });
  };
}
