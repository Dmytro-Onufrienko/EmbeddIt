import { marked, type Token, type Tokens } from "marked";
import { Markdown } from "../../components/Markdown";
import { RunnableCode } from "./RunnableCode";

type Segment = { html: string } | { run: string; language: string; expected?: string };

/**
 * The lesson's Markdown, with each ```c run block as an example the learner runs, and the ```output block right
 * after it as the expected output. ```c fragment is a plain code block (it does not compile on its own).
 */
export const split = (markdown: string): Segment[] => {
  const tokens = marked.lexer(markdown);
  const segments: Segment[] = [];
  let prose: Token[] = [];
  const flush = () => {
    if (prose.length > 0) segments.push({ html: marked.parser(Object.assign(prose, { links: tokens.links })) });
    prose = [];
  };
  for (const token of tokens) {
    const [language = "", ...flags] = token.type === "code" ? ((token as Tokens.Code).lang ?? "").split(/\s+/) : [];
    const last = segments.at(-1);
    if (token.type === "code" && flags.includes("run")) {
      flush();
      segments.push({ run: (token as Tokens.Code).text, language });
    } else if (token.type === "code" && language === "output" && prose.length === 0 && last && "run" in last) {
      last.expected = (token as Tokens.Code).text;
    } else if (token.type !== "space" || prose.length > 0) {
      prose.push(token.type === "code" ? { ...token, lang: language } : token);
    }
  }
  flush();
  return segments;
};

export const LessonContent = ({ markdown }: { markdown: string }) => {
  let examples = 0;
  return (
    <>
      {split(markdown).map((segment, i) =>
        "html" in segment ? (
          <Markdown key={i} html={segment.html} />
        ) : (
          <RunnableCode key={i} code={segment.run} language={segment.language} expected={segment.expected} file={`example-${++examples}.${segment.language}`} />
        ),
      )}
    </>
  );
};
