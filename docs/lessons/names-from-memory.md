# A name typed from memory looks exactly like a name from a source

**What happened.** While building the search lists of two prototypes I typed other spellings of names that I "knew". They were
plausible, and nobody could have told them from the names in the files.

**What it cost.** Nothing: they were found and removed before the first commit of either museum.

**The rule.** The `names` of a search record are read from a content file by code. No string in another script stands in a page
module.
