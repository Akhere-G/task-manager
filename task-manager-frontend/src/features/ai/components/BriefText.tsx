import ReactMarkdown from "react-markdown";

export function BriefText({ text }: { text: string }) {
  return (
    <div className="daily-brief">
      <ReactMarkdown allowedElements={["h1", "h2", "h3", "h4", "p", "strong"]}>
        {text}
      </ReactMarkdown>
    </div>
  );
}
