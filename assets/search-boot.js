/* NEW YORKERS · SEARCH BOOT (2026-12-13)
   For the pages with their own bar instead of site.js (census, map, keystone, museum): any [data-ny-search] element,
   Cmd/Ctrl K, or / (when not typing) opens the site search. assets/search.js loads on first use only. */
(function(){
  "use strict";
  var B = window.NY_BASE || "", j = null;
  function go(e){
    if(e && e.preventDefault) e.preventDefault();
    if(document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    if(window.NY && NY.searchOpen) return NY.searchOpen("");
    if(j) return;
    j = document.createElement("script"); j.src = B + "assets/search.js";
    j.onload = function(){ NY.searchOpen(""); }; document.head.appendChild(j);
  }
  document.addEventListener("click", function(e){ var t = e.target && e.target.closest && e.target.closest("[data-ny-search]"); if(t) go(e); });
  document.addEventListener("keydown", function(e){
    var t = e.target, typing = t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    if((e.metaKey || e.ctrlKey) && !e.altKey && e.key && e.key.toLowerCase() === "k") go(e);
    else if(e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !(window.NY && document.getElementById("nys") && document.getElementById("nys").classList.contains("open"))) go(e);
  });
  window.NY_SEARCH_OPEN = go;
})();
