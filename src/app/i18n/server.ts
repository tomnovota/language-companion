// The interface language of the current request, for server code: the layout, the privacy page
// and the error messages of the API routes that the learner sees.

import { cookies, headers } from "next/headers";
import { localeCookie, pickLocale, translate, type Locale, type MessageKey, type Params } from "./index";

/** The language saved on this device, or else the best match of the browser's languages. */
export function requestLocale(): Locale {
  return pickLocale(cookies().get(localeCookie)?.value, headers().get("accept-language"));
}

/** A text in the language of the current request. */
export function translateForRequest(key: MessageKey, params?: Params) {
  return translate(requestLocale(), key, params);
}
