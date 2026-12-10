// Several page patterns wrap their link cards in an `addressgrid` (the grid used for address specimens). Once every
// pattern has run, a grid that holds nothing but link cards is the same thing as a `communitygrid`, so it is renamed
// and CommunityGrid decides how to draw it: a reference list for plain links, cards when the icons carry meaning.
export function rehypeLinkCardGrids() {
  return (tree: any) => {
    const walk = (node: any) => {
      if (!node || !Array.isArray(node.children)) return;
      if (node.type === "element" && node.tagName === "addressgrid") {
        const elements = node.children.filter((c: any) => c && c.type === "element");
        if (elements.length > 0 && elements.every((c: any) => c.tagName === "communitycard")) {
          node.tagName = "communitygrid";
        }
      }
      node.children.forEach(walk);
    };
    walk(tree);
  };
}
