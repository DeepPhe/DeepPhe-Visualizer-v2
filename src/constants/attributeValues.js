// Label of the bar for attribute rows whose DeepPhe value is empty, on cards that draw their bars
// from `value`. Selections and row keys hold this sentinel, because empty strings are dropped
// throughout; filter requests send it to the API as the instance "".
export const ATTRIBUTE_NO_VALUE = "__no_value__";
export const ATTRIBUTE_NO_VALUE_DISPLAY_LABEL = "No value";
