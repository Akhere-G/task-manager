export function lowestCommonAncestor(a: HTMLElement, b: HTMLElement) {
  let node: HTMLElement | null = a;
  while (node && !node.contains(b)) node = node.parentElement;
  return node;
}

export function comesBefore(a: HTMLElement, b: HTMLElement) {
  return (
    a === b || Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
  );
}
