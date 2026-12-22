// Installation und Offline-Betrieb
{
const b = document.getElementById("install"), ios = document.getElementById("ios");
const app = matchMedia("(display-mode:standalone),(display-mode:fullscreen)").matches || navigator.standalone;
const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
let ask = null;
addEventListener("beforeinstallprompt", e => { e.preventDefault(); ask = e; b.hidden = false; });
addEventListener("appinstalled", () => { ask = null; b.hidden = true; });
if (apple && !app) b.hidden = false; // iOS kennt keinen Installationsdialog, daher eine kurze Anleitung
b.onclick = async () => { if (!ask) return ios.showModal(); const e = ask; ask = null; b.hidden = true; await e.prompt(); };
document.getElementById("iosok").onclick = () => ios.close();
if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(e => console.warn("Offline-Modus nicht verfügbar", e)));
}
