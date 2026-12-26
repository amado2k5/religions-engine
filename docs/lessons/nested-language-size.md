# A size rule on `:lang()` counts twice when marks are nested

**What happened.** `:lang(he) { font-size: 1.12em }` made the divine name larger than the verse around it: the word stood in a span
of its own inside a Hebrew line, `:lang()` also matches children, and `em` multiplied.

**Why it matters here.** A larger divine name would have been a statement that nobody made.

**The rule.** Every size on `:lang()` needs `:lang(x) * { font-size: inherit; line-height: inherit }` beside it.
