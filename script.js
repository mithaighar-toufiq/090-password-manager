if(window.Element&&!Element.prototype.scrollIntoView){Element.prototype.scrollIntoView=function(){};}

"use strict";
var $=function(id){return document.getElementById(id);};
var VAULT_KEY="pwvault-v1";
var ITERATIONS=150000, AUTO_LOCK_MS=5*60*1000;
var vaultKey=null, entries=[], editingId=null, autoLockTimer=null, lockDeadline=0;
function b64(bytes){var s="";bytes.forEach(function(b){s+=String.fromCharCode(b);});return btoa(s);}
function unb64(str){var s=atob(str),out=new Uint8Array(s.length);for(var i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;}
async function deriveKey(password,salt){
  var base=await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveKey"]);
  return crypto.subtle.deriveKey(
    {name:"PBKDF2",salt:salt,iterations:ITERATIONS,hash:"SHA-256"},
    base,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function saveVault(){
  var stored=JSON.parse(localStorage.getItem(VAULT_KEY));
  var iv=crypto.getRandomValues(new Uint8Array(12));
  var cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv:iv},vaultKey,
    new TextEncoder().encode(JSON.stringify(entries)));
  stored.iv=b64(iv);stored.data=b64(new Uint8Array(cipher));
  localStorage.setItem(VAULT_KEY,JSON.stringify(stored));
}
async function tryUnlock(password){
  var stored=JSON.parse(localStorage.getItem(VAULT_KEY));
  var key=await deriveKey(password,unb64(stored.salt));
  var plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:unb64(stored.iv)},key,unb64(stored.data));
  entries=JSON.parse(new TextDecoder().decode(plain));
  vaultKey=key;
}
function isNewVault(){return !localStorage.getItem(VAULT_KEY);}
function setupLockScreen(){
  if(isNewVault()){
    $("lockTitle").textContent="Create your vault";
    $("lockSub").textContent="No vault exists on this device yet. Choose a master password — it encrypts everything and is never stored.";
    $("confirmWrap").hidden=false;$("lockBtn").textContent="Create encrypted vault";
    $("master").autocomplete="new-password";
  }else{
    $("lockTitle").textContent="Unlock your vault";
    $("lockSub").textContent="Enter your master password. Your entries are decrypted only in this tab's memory.";
    $("confirmWrap").hidden=true;$("lockBtn").textContent="Unlock vault";
  }
}
function armAutoLock(){
  clearTimeout(autoLockTimer);
  lockDeadline=Date.now()+AUTO_LOCK_MS;
  autoLockTimer=setTimeout(function(){lockVault("Auto-locked after 5 minutes of inactivity.");},AUTO_LOCK_MS);
  updateLockInfo();
}
function updateLockInfo(){
  if(!vaultKey)return;
  var mins=Math.max(0,Math.round((lockDeadline-Date.now())/60000));
  $("lockInfo").textContent="Auto-lock in ~"+mins+" min";
}
setInterval(updateLockInfo,30000);
["click","keydown"].forEach(function(ev){
  document.addEventListener(ev,function(){if(vaultKey)armAutoLock();});
});
function lockVault(message){
  vaultKey=null;entries=[];editingId=null;
  clearTimeout(autoLockTimer);
  $("vaultPanel").hidden=true;$("lockPanel").hidden=false;
  $("entries").innerHTML="";$("master").value="";$("master2").value="";
  setupLockScreen();
  if(message)$("lockErr").textContent=message;
}
$("lockForm").addEventListener("submit",async function(e){
  e.preventDefault();
  var pw=$("master").value;
  $("lockErr").textContent="";
  if(!window.crypto||!crypto.subtle){$("lockErr").textContent="WebCrypto is unavailable in this browser context, so the vault cannot run safely.";return;}
  if(pw.length<8){$("lockErr").textContent="Master password must be at least 8 characters. Longer is much safer — a sentence works well.";return;}
  $("lockBtn").disabled=true;$("lockBtn").textContent="Working...";
  try{
    if(isNewVault()){
      if(pw!==$("master2").value){$("lockErr").textContent="Passwords do not match. Type the same master password twice.";return;}
      var salt=crypto.getRandomValues(new Uint8Array(16));
      vaultKey=await deriveKey(pw,salt);entries=[];
      localStorage.setItem(VAULT_KEY,JSON.stringify({salt:b64(salt),iv:"",data:""}));
      await saveVault();
    }else{
      await tryUnlock(pw);
    }
    $("lockPanel").hidden=true;$("vaultPanel").hidden=false;
    $("master").value="";$("master2").value="";
    renderEntries();armAutoLock();
    $("vaultMsg").textContent="Vault unlocked. "+entries.length+" entr"+(entries.length===1?"y":"ies")+" stored.";
  }catch(err){
    vaultKey=null;entries=[];
    $("lockErr").textContent="Wrong master password, or the stored vault is corrupted. There is no recovery option.";
  }finally{
    $("lockBtn").disabled=false;setupLockScreen();
  }
});
$("lockNow").onclick=function(){lockVault("Vault locked.");};
function renderEntries(){
  var q=$("search").value.trim().toLowerCase();
  var list=entries.filter(function(en){
    return !q||(en.site+" "+en.user+" "+en.notes).toLowerCase().indexOf(q)>-1;
  }).sort(function(a,b){return a.site.localeCompare(b.site);});
  var box=$("entries");box.innerHTML="";
  if(!list.length){
    var empty=document.createElement("div");empty.className="empty";
    empty.textContent=entries.length?"No entries match your search.":"Your vault is empty. Press + Add entry to store your first password.";
    box.appendChild(empty);return;
  }
  list.forEach(function(en){
    var card=document.createElement("div");card.className="entry";
    var h=document.createElement("h3");h.textContent=en.site;card.appendChild(h);
    if(en.user){var u=document.createElement("div");u.className="user";u.textContent=en.user;card.appendChild(u);}
    if(en.url){var a=document.createElement("div");a.className="url";a.textContent=en.url;card.appendChild(a);}
    var pwLine=document.createElement("div");pwLine.className="pwLine";pwLine.textContent="••••••••••••";
    card.appendChild(pwLine);
    if(en.notes){var n=document.createElement("div");n.className="notes";n.textContent=en.notes;card.appendChild(n);}
    var btns=document.createElement("div");btns.className="entryBtns";
    function mkBtn(label,cls,fn){
      var b=document.createElement("button");b.type="button";b.className="btn small "+cls;b.textContent=label;b.onclick=fn;btns.appendChild(b);return b;
    }
    var shown=false;
    var showBtn=mkBtn("Show","ghost",function(){
      shown=!shown;pwLine.textContent=shown?en.pass:"••••••••••••";showBtn.textContent=shown?"Hide":"Show";
    });
    mkBtn("Copy password","ghost",function(){
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(en.pass).then(
          function(){$("vaultMsg").textContent="Password for "+en.site+" copied. Clear your clipboard after pasting.";},
          function(){$("vaultMsg").textContent="Copy blocked — use Show and copy manually.";});
      }else{$("vaultMsg").textContent="Clipboard unavailable — use Show and copy manually.";}
    });
    mkBtn("Edit","ghost",function(){openEdit(en);});
    mkBtn("Delete","danger",async function(){
      if(!confirm("Delete the entry for "+en.site+"? This cannot be undone."))return;
      entries=entries.filter(function(x){return x.id!==en.id;});
      await saveVault();renderEntries();
      $("vaultMsg").textContent="Deleted "+en.site+".";
    });
    card.appendChild(btns);box.appendChild(card);
  });
}
$("search").addEventListener("input",renderEntries);
function openEdit(en){
  editingId=en?en.id:null;
  $("editTitle").textContent=en?"Edit entry":"Add entry";
  $("fSite").value=en?en.site:"";$("fUser").value=en?en.user:"";
  $("fUrl").value=en?en.url:"";$("fPass").value=en?en.pass:"";
  $("fNotes").value=en?en.notes:"";$("editErr").textContent="";
  $("editPanel").hidden=false;$("fSite").focus();
  $("editPanel").scrollIntoView({behavior:"smooth"});
}
$("addBtn").onclick=function(){openEdit(null);};
$("cancelEdit").onclick=function(){$("editPanel").hidden=true;editingId=null;};
$("genBtn").onclick=function(){
  var chars="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*?";
  var bytes=crypto.getRandomValues(new Uint8Array(20)),out="";
  bytes.forEach(function(b){out+=chars[b%chars.length];});
  $("fPass").value=out;
};
$("editForm").addEventListener("submit",async function(e){
  e.preventDefault();
  var site=$("fSite").value.trim(),pass=$("fPass").value;
  if(!site){$("editErr").textContent="Site / app name is required.";return;}
  if(!pass){$("editErr").textContent="Password is required — type one or press Generate strong.";return;}
  var data={site:site,user:$("fUser").value.trim(),url:$("fUrl").value.trim(),pass:pass,notes:$("fNotes").value.trim()};
  if(editingId){
    entries=entries.map(function(x){return x.id===editingId?Object.assign({id:x.id},data):x;});
  }else{
    data.id=Date.now()+"-"+Math.random().toString(36).slice(2,8);
    entries.push(data);
  }
  await saveVault();
  $("editPanel").hidden=true;editingId=null;
  renderEntries();
  $("vaultMsg").textContent="Saved "+site+" (vault re-encrypted).";
});
setupLockScreen();
