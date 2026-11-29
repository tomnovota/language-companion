// Reading a translation while the model is still writing it. The answer is JSON in the order of
// translationJsonSchema: title, situation and layout first, then the pieces one after another.
// The scanner hands out the head as soon as "pieces" starts, and each piece the moment its object
// is closed, so the browser can show the text line by line. The full answer is parsed again at the
// end; what the scanner found is only a preview of it.

export type SceneHead = { title: string; situation: string; layout: string };

export class SceneScanner {
  private text = "";
  /** Where the next piece may start; -1 until the pieces array has started. */
  private cursor = -1;
  private headSent = false;

  /** Adds the next part of the answer; returns the head (once) and the pieces closed by it. */
  feed(chunk: string): { head?: SceneHead; pieces: unknown[] } {
    this.text += chunk;
    const result: { head?: SceneHead; pieces: unknown[] } = { pieces: [] };
    if (this.cursor < 0) {
      const match = /"pieces"\s*:\s*\[/.exec(this.text);
      if (!match) return result;
      this.cursor = match.index + match[0].length;
      if (!this.headSent) {
        this.headSent = true;
        // Everything before "pieces" is the complete head: {"title":…,"situation":…,"layout":…,
        try {
          const head = JSON.parse(`${this.text.slice(0, match.index).replace(/,\s*$/, "")}}`) as Partial<SceneHead>;
          result.head = { title: String(head.title ?? ""), situation: String(head.situation ?? ""), layout: String(head.layout ?? "") };
        } catch {
          // Written in another order: no head early, the end result has it.
        }
      }
    }
    for (;;) {
      const piece = this.nextObject();
      if (!piece) break;
      result.pieces.push(piece);
    }
    return result;
  }

  /** The next complete {…} of the pieces array after the cursor, or null while it is still being written. */
  private nextObject(): unknown | null {
    let start = this.cursor;
    while (start < this.text.length && /[\s,]/.test(this.text[start])) start++;
    if (start >= this.text.length || this.text[start] !== "{") return null;
    let depth = 0;
    let inString = false;
    for (let index = start; index < this.text.length; index++) {
      const char = this.text[index];
      if (inString) {
        if (char === "\\") index++;
        else if (char === "\"") inString = false;
      } else if (char === "\"") {
        inString = true;
      } else if (char === "{") {
        depth++;
      } else if (char === "}" && --depth === 0) {
        this.cursor = index + 1;
        try {
          return JSON.parse(this.text.slice(start, index + 1)) as unknown;
        } catch {
          return null;
        }
      }
    }
    return null;
  }
}
