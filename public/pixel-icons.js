/* Pixel icon presentation only; source text and game state remain unchanged. */
(() => {
 'use strict';
 const icons = {"🎵✕": "px_music_off", "🧑‍🏫": "px_chart", "🗝️": "px_key", "🕹️": "v_lever_off", "⚙️": "px_gear", "❄️": "px_snow", "⚠️": "px_danger", "🔊": "px_sound", "🔇": "px_mute", "🎒": "px_bag", "👑": "crown", "✅": "px_correct", "❌": "px_incorrect", "🚪": "px_exit", "🔒": "px_locked", "🔐": "px_locked", "🔘": "px_pressure", "🧱": "px_brick", "💬": "px_together", "📜": "px_scroll", "📦": "crate_idle", "🎨": "px_palette", "💎": "px_gem", "🔎": "px_look", "💡": "px_hint", "✨": "px_star", "📣": "px_megaphone", "📢": "px_megaphone", "🤝": "px_together", "🤖": "ai_badge", "🧒": "ch_0", "🎮": "px_gamepad", "📊": "px_chart", "👁": "px_look", "🏰": "px_castle", "📺": "px_screen", "💾": "px_save", "📂": "px_folder", "🥇": "medal_gold", "🥈": "medal_silver", "🥉": "medal_bronze", "🏅": "medal_gold", "⭐": "px_star", "⏳": "px_hourglass", "⏱": "px_clock", "⏰": "px_clock", "⏭": "px_next", "⏸": "px_pause", "▶": "px_play", "◀": "px_go_left", "⬇": "px_go_down", "🌳": "px_tree", "👉": "px_go_right", "✋": "px_wait", "🆘": "px_help"};
 const keys = Object.keys(icons).sort((a,b)=>b.length-a.length);
 const pattern = keys.join('|');
 const split = new RegExp('('+pattern+')','gu');
 const match = new RegExp(pattern,'u');
 const skip = 'script,style,textarea,input,select,option,[contenteditable],.cq-pixel-token,.passage,.opt,.tile,.ko,.big';
 window.CQPixelIcons = {icons, keys};
 const patch = node => {
   if (node.nodeType !== 3 || !node.parentElement || node.parentElement.closest(skip) || !match.test(node.data)) return;
   const frag=document.createDocumentFragment();
   for (const part of node.data.split(split)) {
     if (!part) continue;
     if (!Object.hasOwn(icons,part)) {frag.append(document.createTextNode(part));continue;}
     const span=document.createElement('span'); span.className='cq-pixel-token';
     const img=document.createElement('img'); img.src='img/g/'+icons[part]+'.png'; img.alt=''; img.decoding='async';
     const original=document.createElement('span'); original.className='cq-pixel-original'; original.textContent=part;
     span.append(img,original); frag.append(span);
   }
   node.replaceWith(frag);
 };
 const scan = node => {
   if(node.nodeType===3){patch(node);return;}
   if(node.nodeType!==1 || node.closest(skip))return;
   const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT); const nodes=[];
   while(walker.nextNode())nodes.push(walker.currentNode);
   nodes.forEach(patch);
 };
 scan(document.body);
 new MutationObserver(records=>{for(const r of records){if(r.type==='characterData')patch(r.target);else r.addedNodes.forEach(scan);}}).observe(document.body,{subtree:true,childList:true,characterData:true});
})();
