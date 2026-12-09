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

export function getThemeInitScript({
  cookieKey = themeCookieKey,
  defaultTheme = "system",
  enableSystem = true,
  storageKey = themeStorageKey,
  scaleCookieKey = uiScaleCookieKey,
  scaleStorageKey = uiScaleStorageKey,
  defaultScale = defaultUiScale,
}: ThemeInitScriptOptions = {}) {
  return `(function(){try{var cookieKey=${JSON.stringify(cookieKey)};var maxAge=${JSON.stringify(themeCookieMaxAgeSeconds)};var storageKey=${JSON.stringify(storageKey)};var defaultTheme=${JSON.stringify(defaultTheme)};var enableSystem=${JSON.stringify(enableSystem)};var cookiePrefix=cookieKey+"=";var readCookie=function(){var cookies=document.cookie?document.cookie.split("; "):[];for(var index=0;index<cookies.length;index+=1){if(cookies[index].indexOf(cookiePrefix)===0){return decodeURIComponent(cookies[index].slice(cookiePrefix.length));}}return null;};var storedTheme=localStorage.getItem(storageKey);if(!(storedTheme==="light"||storedTheme==="dark"||storedTheme==="system")){storedTheme=readCookie();}if(!(storedTheme==="light"||storedTheme==="dark"||storedTheme==="system")){try{var legacyTheme=localStorage.getItem("boardui:theme");if(legacyTheme==="dark"||legacyTheme==="light"){storedTheme=legacyTheme;localStorage.setItem(storageKey,legacyTheme);document.cookie=cookieKey+"="+encodeURIComponent(legacyTheme)+"; Path=/; Max-Age="+maxAge+"; SameSite=Lax"+(window.location.protocol==="https:"?"; Secure":"");try{localStorage.removeItem("boardui:theme");}catch(removeError){}}}catch(migrateError){}}var theme=storedTheme==="light"||storedTheme==="dark"||storedTheme==="system"?storedTheme:defaultTheme;var resolvedTheme=theme==="dark"?"dark":theme==="system"&&enableSystem&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";var root=document.documentElement;root.classList.toggle("dark",resolvedTheme==="dark");root.style.colorScheme=resolvedTheme;var scaleCookieKey=${JSON.stringify(scaleCookieKey)};var scaleStorageKey=${JSON.stringify(scaleStorageKey)};var defaultScale=${JSON.stringify(defaultScale)};var scalePercents=${JSON.stringify(uiScaleRootFontSizePercent)};var scaleCookiePrefix=scaleCookieKey+"=";var readScaleCookie=function(){var cookies=document.cookie?document.cookie.split("; "):[];for(var index=0;index<cookies.length;index+=1){if(cookies[index].indexOf(scaleCookiePrefix)===0){return decodeURIComponent(cookies[index].slice(scaleCookiePrefix.length));}}return null;};var storedScale=localStorage.getItem(scaleStorageKey);if(!(storedScale==="small"||storedScale==="default"||storedScale==="large")){storedScale=readScaleCookie();}var scale=storedScale==="small"||storedScale==="default"||storedScale==="large"?storedScale:defaultScale;root.dataset.uiScale=scale;var percent=scalePercents[scale]||100;root.style.fontSize=percent+"%";}catch(e){}})();`;
}

