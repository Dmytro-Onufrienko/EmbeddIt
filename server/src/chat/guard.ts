/**
 * The output guardrail for task pages: the prompt asks the model not to write the solution, but some models do it
 * anyway. A code block longer than MAX_LINES is replaced by a note before it reaches the learner, so pointing at a line
 * still works and a whole function does not. Works on the stream line by line, so the answer still streams.
 */
export const MAX_LINES = 3;

export const HIDDEN = { en: "[code hidden: the tutor gives hints, not solutions]", uk: "[код приховано: тьютор дає підказки, а не розв'язки]" };

const FENCE = /^\s*```/;

export const limitCode = (lang: keyof typeof HIDDEN, maxLines = MAX_LINES): TransformStream<string, string> => {
  let line = "";
  let midLine = false; // part of the current line was already sent: the rest cannot open a fence
  let block: string[] | null = null; // the lines of an open code block, fences included

  const closeBlock = (controller: TransformStreamDefaultController<string>) => {
    const body = block!.slice(1, FENCE.test(block!.at(-1) ?? "") && block!.length > 1 ? -1 : undefined);
    controller.enqueue(body.length > maxLines ? `${HIDDEN[lang]}\n` : block!.join(""));
    block = null;
  };

  const take = (text: string, controller: TransformStreamDefaultController<string>) => {
    if (midLine) {
      midLine = false;
      controller.enqueue(text);
    } else if (block) {
      block.push(text);
      if (block.length > 1 && FENCE.test(text)) closeBlock(controller);
    } else if (FENCE.test(text)) block = [text];
    else controller.enqueue(text);
  };

  return new TransformStream({
    transform(chunk, controller) {
      line += chunk;
      let end: number;
      while ((end = line.indexOf("\n")) >= 0) {
        take(line.slice(0, end + 1), controller);
        line = line.slice(end + 1);
      }
      // Prose streams as it comes; only a line that may open a fence waits for its end.
      if (!block && line && (midLine || !("```".startsWith(line.trimStart().slice(0, 3)) || FENCE.test(line)))) {
        controller.enqueue(line);
        line = "";
        midLine = true;
      }
    },
    flush(controller) {
      if (line) take(line, controller);
      if (block) closeBlock(controller);
    },
  });
};
