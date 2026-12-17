/** HTML rendered at build time from the repo's own Markdown (task statements, hints): trusted content, not user input. */
export const Markdown = ({ html }: { html: string }) => {
  return <div className="prose" dangerouslySetInnerHTML={{ __html: html }} />;
};
