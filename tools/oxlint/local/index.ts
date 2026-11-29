import { eslintCompatPlugin } from "@oxlint/plugins";

import { noCommentsRule } from "./no-comments.ts";

const localPlugin = eslintCompatPlugin({
  meta: { name: "local" },
  rules: {
    "no-comments": noCommentsRule,
  },
});

export default localPlugin;
