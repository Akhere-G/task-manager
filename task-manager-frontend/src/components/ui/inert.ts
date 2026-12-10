export function makeOthersInert(dialog: HTMLElement | null) {
  const inerted = Array.from(document.body.children).filter(
    (element) =>
      !element.contains(dialog) &&
      !element.hasAttribute("inert") &&
      !element.hasAttribute("data-toast-region"),
  );
  inerted.forEach((element) => element.setAttribute("inert", ""));
  return () => inerted.forEach((element) => element.removeAttribute("inert"));
}
