import { initializeApp } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-app.js";
import { getFirestore, doc, setDoc, updateDoc, onSnapshot, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.5.0/firebase-firestore.js";

/* 1) Paste your Firebase web app config below.
   Firebase Console -> Project settings -> General -> Your apps -> Web app */
const firebaseConfig = {
  apiKey: "AIzaSyBfviGopy7oBk4nLGYfkmCVKqnH1GtuRMA",
  authDomain: "dise-e01c7.firebaseapp.com",
  projectId: "dise-e01c7",
  storageBucket: "dise-e01c7.firebasestorage.app",
  messagingSenderId: "795566273429",
  appId: "1:795566273429:web:0bdd30c8aa7e89641a3c9c"
};

const $ = (id) => document.getElementById(id);
const prompts = {
  couples: ["Share your sweetest memory together","Give one genuine compliment","Describe your perfect day together","Tell a funny moment you both remember","Say one thing you appreciate","Choose a song for this moment","Share a dream you both can support","Recreate your first hello","Name one little thing that makes you smile","Say thank you for something small","Plan a surprise date under 500 rupees","Take turns describing your perfect lazy Sunday","Ask: what makes you feel most loved?","Do a 10-second eye-contact challenge","Make a tiny promise for this week"],
  lovers: ["What was your first impression?","Share a moment you felt understood","Give a thoughtful compliment","Describe your ideal weekend","Name a song that fits your vibe","Share one thing you admire","Tell a harmless funny secret","Plan a simple happy memory","What always makes you laugh?","Say one kind thing out loud","Guess each other’s comfort food","Ask one curious question you have never asked","Create a two-word nickname for your vibe","Describe a place you want to explore together","Share one brave thing you want to try"],
  oneSide: ["Write a kind note to yourself","Name a quality you value in yourself","Share a song that matches your mood","Describe your happiest memory","Give yourself a confidence boost","Say one thing you are grateful for","Share a dream for your future","Name someone who inspires you","Tell a joke to make the room smile","Choose one positive thought for today","Celebrate one small win from this week","Take three calm breaths and name your feeling","Design your ideal self-care evening","Say one boundary you are proud of","Share one thing you are ready to learn"],
  friendship: ["Tell your funniest shared memory","Give your friend a hype speech","Describe your first meeting","Do your best silly impression","Name one thing you respect","Choose a friendship anthem","Share a harmless embarrassing moment","Plan a mini adventure","Say your friend's best quality","Create a secret handshake","Vote on your next snack stop","Tell a story in exactly five words","Swap phones and pick one wholesome photo","Invent a team name and victory pose","Share one thing you want to celebrate together"],
  besties: ["Do a 5-second dance","Make your funniest face","Tell a silly joke","Guess your friend's favourite snack","Recreate a famous pose","Give a dramatic movie dialogue","Say three nice things","Invent a funny nickname","Share your funniest chat memory","Do a friendly victory pose","Do a rapid-fire this-or-that round","Create a fake movie title about your friendship","Draw each other in 20 seconds","Make up a ridiculous product to sell together","End with your loudest friendship cheer"]
};
const modeNames = {couples:"Couples",lovers:"Lovers","oneSide":"One-side lovers",friendship:"Friendship",besties:"Best friends"};
let app, db, roomId = null, myPlayer = null, roomUnsub = null, currentRoom = null;
let selectedMode = "couples", selectedPrompt = null, diceValue = null, photoData = ["",""];
let wheelRotation = 0, spinBusy = false, diceBusy = false, audioCtx = null;

function showToast(message){const t=$("toast");t.textContent=message;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2600)}
function setStatus(message){$("setupStatus").textContent=message}
async function copyText(text){
  if(navigator.clipboard?.writeText)return navigator.clipboard.writeText(text);
  const area=document.createElement("textarea");area.value=text;area.setAttribute("readonly","");area.style.position="fixed";area.style.opacity="0";document.body.appendChild(area);area.select();document.execCommand("copy");area.remove();
}
function sound(type="tick"){
  try{
    audioCtx ||= new (window.AudioContext||window.webkitAudioContext)();
    if(audioCtx.state==="suspended") audioCtx.resume();
    const osc=audioCtx.createOscillator(), gain=audioCtx.createGain();
    osc.connect(gain);gain.connect(audioCtx.destination);
    const now=audioCtx.currentTime;
    const configs={tick:[520,.045,"square"],roll:[150,.13,"triangle"],win:[740,.22,"sine"],click:[340,.07,"sine"]};
    const [freq,duration,wave]=configs[type]||configs.tick;
    osc.type=wave;osc.frequency.setValueAtTime(freq,now);
    if(type==="roll")osc.frequency.exponentialRampToValueAtTime(70,now+duration);
    if(type==="win")osc.frequency.exponentialRampToValueAtTime(1120,now+duration);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.12,now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.start(now);osc.stop(now+duration+.02);
  }catch(e){/* Sound is optional if browser audio is unavailable. */}
}
function initials(name){return (name||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase()}
function makeRoomCode(){return String(Math.floor(100000+Math.random()*900000))}
function getNames(){return [ $("playerName1").value.trim()||"Player One", $("playerName2").value.trim()||"Player Two" ]}
function playerObject(name,photo){return {name,photo:photo||"",score:0,joinedAt:Date.now()}}
function setAvatar(el,player,fallback){el.textContent=initials(player?.name||fallback);el.style.backgroundImage=player?.photo?`url("${player.photo}")`:"none";if(player?.photo)el.textContent=""}
function resizePhoto(file,index){
  if(!file)return;
  if(!file.type.startsWith("image/"))return showToast("Please choose an image file.");
  const reader=new FileReader();
  reader.onload=()=>{
    const img=new Image();img.onload=()=>{
      const canvas=document.createElement("canvas"),max=180,scale=Math.min(1,max/Math.max(img.width,img.height));
      canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
      canvas.getContext("2d").drawImage(img,0,0,canvas.width,canvas.height);
      photoData[index]=canvas.toDataURL("image/jpeg",.68);
      const el=$(`avatarPreview${index+1}`);el.style.backgroundImage=`url("${photoData[index]}")`;el.textContent="";
    };img.src=reader.result;
  };reader.readAsDataURL(file);
}
$("photo1").addEventListener("change",e=>resizePhoto(e.target.files[0],0));
$("photo2").addEventListener("change",e=>resizePhoto(e.target.files[0],1));

function initFirebase(){
  if(db)return;
  if(!firebaseConfig.apiKey || firebaseConfig.apiKey.startsWith("PASTE_") || firebaseConfig.appId.includes("PASTE_"))throw new Error("Firebase is not configured yet. Add the web app config first.");
  app=initializeApp(firebaseConfig);db=getFirestore(app);
}
function roomRef(id){return doc(db,"gameRooms",id)}
function renderMode(){
  $("modeGrid").querySelectorAll(".mode-card").forEach(b=>b.classList.toggle("active",b.dataset.mode===selectedMode));
  $("wheel").style.background="conic-gradient(#f46ba9 0deg 36deg,#8f78e8 36deg 72deg,#57c6d8 72deg 108deg,#f2a35f 108deg 144deg,#c879d9 144deg 180deg,#648ce2 180deg 216deg,#e36f91 216deg 252deg,#72bca8 252deg 288deg,#a68be8 288deg 324deg,#e7b35f 324deg 360deg)";
}
$("modeGrid").addEventListener("click",e=>{const b=e.target.closest("[data-mode]");if(!b)return;selectedMode=b.dataset.mode;renderMode();sound("click")});

async function createRoom(){
  try{
    initFirebase();setStatus("Creating your room…");$("createRoomBtn").disabled=true;
    const code=makeRoomCode(),names=getNames(),players=[playerObject(names[0],photoData[0]),null];
    const data={roomId:code,mode:selectedMode,modeName:modeNames[selectedMode],players,turn:0,round:1,status:"waiting",activePrompt:null,diceValue:null,spinNonce:0,createdAt:serverTimestamp(),updatedAt:serverTimestamp()};
    await setDoc(roomRef(code),data);
    roomId=code;myPlayer=0;startRoomListener();showGame();setStatus("");
  }catch(err){setStatus(err.message||"Could not create room.");$("createRoomBtn").disabled=false}
}
async function joinRoom(){
  try{
    initFirebase();const code=$("roomCodeInput").value.trim().replace(/\D/g,"");
    if(code.length!==6)return setStatus("Enter a valid 6-digit room code.");
    const ref=roomRef(code);setStatus("Joining room…");
    await runTransaction(db,async tx=>{
      const snap=await tx.get(ref);if(!snap.exists())throw new Error("Room not found. Check the code.");
      const data=snap.data();if(data.players?.[1])throw new Error("This room already has two players.");
      const names=getNames();data.players[1]=playerObject(names[1],photoData[1]);data.status="ready";data.updatedAt=serverTimestamp();tx.update(ref,{players:data.players,status:"ready",updatedAt:serverTimestamp()});
    });
    roomId=code;myPlayer=1;startRoomListener();showGame();setStatus("");
  }catch(err){setStatus(err.message||"Could not join room.")}
}
function showGame(){
  $("setupPanel").classList.add("hidden");$("gameArea").classList.remove("hidden");$("roomCodeLabel").textContent=roomId;
  window.scrollTo({top:0,behavior:"smooth"});
}
function startRoomListener(){
  if(roomUnsub)roomUnsub();
  roomUnsub=onSnapshot(roomRef(roomId),snap=>{
    if(!snap.exists()){showToast("This room no longer exists.");return}
    currentRoom=snap.data();renderRoom();
  },err=>{$("connectionState").innerHTML="<i></i> Offline";showToast("Connection issue: "+err.message)});
}
function renderRoom(){
  if(!currentRoom)return;
  const p=currentRoom.players||[];
  const a=p[0]||{name:"Waiting…"},b=p[1]||{name:"Waiting for player"};
  $("scoreName1").textContent=a.name;$("scoreName2").textContent=b.name;
  $("score1").textContent=a.score||0;$("score2").textContent=b.score||0;
  setAvatar($("scoreAvatar1"),a,"P1");setAvatar($("scoreAvatar2"),b,"P2");
  $("roundNumber").textContent=currentRoom.round||1;
  $("connectionState").innerHTML="<i></i> Live";
  const turn=currentRoom.turn||0,turnName=p[turn]?.name||"Player One";
  $("turnBanner").textContent=p[1]?`${turnName}'s turn`:"Waiting for player two to join…";
  $("scorePlayer1").classList.toggle("is-turn",turn===0);$("scorePlayer2").classList.toggle("is-turn",turn===1);
  $("spinBtn").disabled=!p[1]||myPlayer!==turn||spinBusy;
  $("rollBtn").disabled=!p[1]||myPlayer!==turn||diceBusy;
  $("completeBtn").disabled=!p[1]||myPlayer!==turn||!currentRoom.activePrompt;
  if(currentRoom.activePrompt){
    selectedPrompt=currentRoom.activePrompt;
    $("challengeText").textContent=selectedPrompt;
    $("wheelResult").classList.remove("hidden");$("wheelResultText").textContent=selectedPrompt;
  }else{$("challengeText").textContent="Spin the wheel to get your first prompt.";$("wheelResult").classList.add("hidden")}
  if(currentRoom.diceValue){$("dice").dataset.value=currentRoom.diceValue;$("diceCaption").textContent=`You rolled ${currentRoom.diceValue}!`; $("diceResult").classList.remove("hidden");$("diceResultText").textContent=`${currentRoom.diceValue} points`;}
  else{$("dice").dataset.value="";$("diceResult").classList.add("hidden");$("diceCaption").textContent="Roll to reveal your number"}
  if(currentRoom.spinNonce&&currentRoom.spinNonce!==window.lastSpinNonce){window.lastSpinNonce=currentRoom.spinNonce;const angle=(currentRoom.spinIndex||0)*36;wheelRotation+=1800+(360-angle);$("wheel").style.transition="none";$("wheel").style.transform=`rotate(${wheelRotation%360}deg)`;requestAnimationFrame(()=>{$("wheel").style.transition="transform 5s cubic-bezier(.12,.72,.08,1)";$("wheel").style.transform=`rotate(${wheelRotation}deg)`});}
}
async function spinWheel(){
  if(spinBusy||!currentRoom||myPlayer!==(currentRoom.turn||0))return;
  spinBusy=true;$("spinBtn").disabled=true;sound("tick");
  const list=prompts[currentRoom.mode]||prompts.couples;
  const index=Math.floor(Math.random()*10);
  wheelRotation+=1800+(360-index*36);$("wheel").style.transform=`rotate(${wheelRotation}deg)`;
  let tickCount=0;const tickTimer=setInterval(()=>{sound("tick");tickCount++},230);
  setTimeout(async()=>{
    clearInterval(tickTimer);sound("win");
    try{
      await updateDoc(roomRef(roomId),{activePrompt:list[index],spinIndex:index,spinNonce:(currentRoom.spinNonce||0)+1,updatedAt:serverTimestamp()});
    }catch(e){showToast("Could not save spin result: "+e.message)}
    spinBusy=false;renderRoom();
  },5000);
}
async function rollDice(){
  if(diceBusy||!currentRoom||myPlayer!==(currentRoom.turn||0))return;
  diceBusy=true;$("rollBtn").disabled=true;$("dice").classList.add("rolling");sound("roll");
  const value=1+Math.floor(Math.random()*6);
  setTimeout(async()=>{
    $("dice").classList.remove("rolling");$("dice").dataset.value=value;sound("win");
    try{await updateDoc(roomRef(roomId),{diceValue:value,updatedAt:serverTimestamp()})}
    catch(e){showToast("Could not save dice result: "+e.message)}
    diceBusy=false;renderRoom();
  },1600);
}
async function completeRound(){
  if(!currentRoom?.activePrompt||myPlayer!==(currentRoom.turn||0))return;
  try{
    await runTransaction(db,async tx=>{
      const snap=await tx.get(roomRef(roomId));if(!snap.exists())throw new Error("Room closed.");
      const d=snap.data(),players=[...(d.players||[])],turn=d.turn||0;
      if(!players[turn])throw new Error("Player missing.");
      players[turn]={...players[turn],score:(players[turn].score||0)+(d.diceValue||1)};
      tx.update(roomRef(roomId),{players,turn:turn===0?1:0,round:(d.round||1)+1,activePrompt:null,diceValue:null,updatedAt:serverTimestamp()});
    });
    sound("win");showToast("Points added! Next player's turn.");
  }catch(e){showToast(e.message)}
}
async function skipRound(){
  if(!currentRoom||myPlayer!==(currentRoom.turn||0))return;
  try{await updateDoc(roomRef(roomId),{turn:myPlayer===0?1:0,round:(currentRoom.round||1)+1,activePrompt:null,diceValue:null,updatedAt:serverTimestamp()});showToast("Round skipped.");}
  catch(e){showToast(e.message)}
}
$("createRoomBtn").addEventListener("click",createRoom);
$("joinRoomBtn").addEventListener("click",joinRoom);
$("spinBtn").addEventListener("click",spinWheel);
$("rollBtn").addEventListener("click",rollDice);
$("completeBtn").addEventListener("click",completeRound);
$("skipBtn").addEventListener("click",skipRound);
$("copyRoomBtn").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(roomId);showToast("Room code copied!")}catch(e){showToast("Room code: "+roomId)}});
$("leaveBtn").addEventListener("click",()=>{if(roomUnsub)roomUnsub();roomUnsub=null;roomId=null;myPlayer=null;currentRoom=null;selectedPrompt=null;$("gameArea").classList.add("hidden");$("setupPanel").classList.remove("hidden");$("createRoomBtn").disabled=false;window.scrollTo({top:0,behavior:"smooth"})});
$("shareAppBtn").addEventListener("click",async()=>{
  const shareData={title:"Love Dose",text:"Play Love Dose together — download the latest APK from the project page.",url:"https://github.com/MadhuXLabs/couplegame"};
  try{
    if(navigator.share) await navigator.share(shareData);
    else {await copyText(`${shareData.text} ${shareData.url}`);showToast("APK link copied — share it with your person!");}
  }catch(err){if(err?.name!=="AbortError")showToast("Could not open sharing. Copy the project link from GitHub.");}
});
renderMode();
