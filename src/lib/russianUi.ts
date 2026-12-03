import dictionary from "../../dictionaries/ru.json";
import messages from "./russianUiMessages.json";

// These Russian labels replace existing inline English UI defaults. Keep them
// local to Russian until the same UI is translated for the other locales,
// without expanding the shared dictionary schema or changing their fallbacks.
export default {
  ...dictionary,
  ...messages,
  common: { ...dictionary.common, ...messages.common },
  navigation: { ...dictionary.navigation, ...messages.navigation },
  footer: { ...dictionary.footer, ...messages.footer },
};
