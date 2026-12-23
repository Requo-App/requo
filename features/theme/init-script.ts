import {
  themeCookieKey,
  themeCookieMaxAgeSeconds,
  themeStorageKey,
  type ThemePreference,
} from "@/features/theme/types";
import {
  defaultUiScale,
  uiScaleCookieKey,
  uiScaleRootFontSizePercent,
  uiScaleStorageKey,
  type UiScale,
} from "@/features/theme/ui-scale-types";

type ThemeInitScriptOptions = {
  cookieKey?: string;
  defaultTheme?: ThemePreference;
  enableSystem?: boolean;
  storageKey?: string;
  scaleCookieKey?: string;
  scaleStorageKey?: string;
  defaultScale?: UiScale;
};

const inlineScriptEscapes: Record<string, string> = {
  "&": "\\u0026",
  "<": "\\u003c",
  ">": "\\u003e",
  "\u2028": "\\u2028",
  "\u2029": "\\u2029",
};

function serializeForInlineScript(value: unknown) {
  return (JSON.stringify(value) ?? "null").replace(
    /[<>&\u2028\u2029]/g,
    (character) => inlineScriptEscapes[character] ?? character,
  );
}

export function getThemeInitScript({
  cookieKey = themeCookieKey,
  defaultTheme = "system",
  enableSystem = true,
  storageKey = themeStorageKey,
  scaleCookieKey = uiScaleCookieKey,
  scaleStorageKey = uiScaleStorageKey,
  defaultScale = defaultUiScale,
}: ThemeInitScriptOptions = {}) {
  return `(function(){try{var cookieKey=${serializeForInlineScript(cookieKey)};var maxAge=${serializeForInlineScript(themeCookieMaxAgeSeconds)};var storageKey=${serializeForInlineScript(storageKey)};var defaultTheme=${serializeForInlineScript(defaultTheme)};var enableSystem=${serializeForInlineScript(enableSystem)};var cookiePrefix=cookieKey+"=";var readCookie=function(){var cookies=document.cookie?document.cookie.split("; "):[];for(var index=0;index<cookies.length;index+=1){if(cookies[index].indexOf(cookiePrefix)===0){return decodeURIComponent(cookies[index].slice(cookiePrefix.length));}}return null;};var storedTheme=localStorage.getItem(storageKey);if(!(storedTheme==="light"||storedTheme==="dark"||storedTheme==="system")){storedTheme=readCookie();}if(!(storedTheme==="light"||storedTheme==="dark"||storedTheme==="system")){try{var legacyTheme=localStorage.getItem("boardui:theme");if(legacyTheme==="dark"||legacyTheme==="light"){storedTheme=legacyTheme;localStorage.setItem(storageKey,legacyTheme);document.cookie=cookieKey+"="+encodeURIComponent(legacyTheme)+"; Path=/; Max-Age="+maxAge+"; SameSite=Lax"+(window.location.protocol==="https:"?"; Secure":"");try{localStorage.removeItem("boardui:theme");}catch(removeError){}}}catch(migrateError){}}var theme=storedTheme==="light"||storedTheme==="dark"||storedTheme==="system"?storedTheme:defaultTheme;var resolvedTheme=theme==="dark"?"dark":theme==="system"&&enableSystem&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var root=document.documentElement;root.classList.toggle("dark",resolvedTheme==="dark");root.style.colorScheme=resolvedTheme;var scaleCookieKey=${serializeForInlineScript(scaleCookieKey)};var scaleStorageKey=${serializeForInlineScript(scaleStorageKey)};var defaultScale=${serializeForInlineScript(defaultScale)};var scalePercents=${serializeForInlineScript(uiScaleRootFontSizePercent)};var scaleCookiePrefix=scaleCookieKey+"=";var readScaleCookie=function(){var cookies=document.cookie?document.cookie.split("; "):[];for(var index=0;index<cookies.length;index+=1){if(cookies[index].indexOf(scaleCookiePrefix)===0){return decodeURIComponent(cookies[index].slice(scaleCookiePrefix.length));}}return null;};var storedScale=localStorage.getItem(scaleStorageKey);if(!(storedScale==="small"||storedScale==="default"||storedScale==="large")){storedScale=readScaleCookie();}var scale=storedScale==="small"||storedScale==="default"||storedScale==="large"?storedScale:defaultScale;root.dataset.uiScale=scale;var percent=scalePercents[scale]||100;root.style.fontSize=percent+"%";}catch(e){}})();`;
}

