/**
 * Groups an essay into one <section> per h2, with the heading beside its text, for the two-column layout.
 * The page cover already shows the title, so an opening h1 that repeats it is dropped.
 * An h1 that says something else is kept as the first section's heading.
 */
export function rehypeSections() {
  return (tree, file) => {
    const title = plain(file.data.astro?.frontmatter?.title ?? '');
    const sections = [];
    let current;
    const start = (heading) => {
      current = { heading, body: [] };
      sections.push(current);
    };
    start();

    for (const node of tree.children) {
      if (node.type === 'text' && !node.value.trim()) continue;
      if (node.tagName === 'h1' && sections.length === 1 && !current.body.length) {
        if (plain(text(node)) !== title) current.heading = { ...node, tagName: 'h2' };
      } else if (node.tagName === 'h2') {
        start(node);
      } else {
        current.body.push(node);
      }
    }

    tree.children = sections
      .filter(({ heading, body }) => heading || body.length)
      .map(({ heading, body }) => {
        // A rule right before the next heading is redundant: the gap between sections already separates them.
        while (body.at(-1)?.tagName === 'hr') body.pop();
        return element('section', [...(heading ? [heading] : []), element('div', body)]);
      });
  };
}

const element = (tagName, children) => ({ type: 'element', tagName, properties: {}, children });
const text = (node) => node.value ?? (node.children ?? []).map(text).join('');
const plain = (value) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
