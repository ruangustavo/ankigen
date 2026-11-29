import { defineRule } from "@oxlint/plugins";

const toolDirectivePattern =
  /^\s*(?:oxlint-(?:disable|enable)|eslint-(?:disable|enable)|@ts-expect-error|@jsxImportSource|<reference\s)/u;

const typeAssertionSafetyNotePattern = /^\s*\*?\s*SAFETY\s*:\s*\S/u;

const message =
  "Comments are not allowed. Instead of explaining the code, make the code explain itself: give the variable or function a name that states its intent, extract the block into a function named after the domain concept, replace magic numbers and strings with named constants, encode what the comment merely claimed in a literal union or a dedicated type, and split long conditions into named booleans. If the comment recorded a product decision, it belongs in `specs/`.";

function isAllowedComment(commentText: string): boolean {
  const tripleSlashText = commentText.startsWith("/") ? commentText.slice(1) : commentText;

  return (
    toolDirectivePattern.test(tripleSlashText) ||
    typeAssertionSafetyNotePattern.test(commentText)
  );
}

export const noCommentsRule = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Disallow comments other than tool directives and SAFETY notes." },
    messages: { noComments: message },
  },
  createOnce(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (isAllowedComment(comment.value)) continue;
          context.report({ loc: comment.loc, messageId: "noComments" });
        }
      },
    };
  },
});
