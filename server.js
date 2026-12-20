const express=require("express"),http=require("http"),{Server}=require("socket.io"),{TikTokLiveConnection,WebcastEvent}=require("tiktok-live-connector");
const app=express(),server=http.createServer(app),io=new Server(server,{cors:{origin:"*"}});
app.use(express.json({limit:"20kb"}));
app.use((req,res,next)=>{res.setHeader("Access-Control-Allow-Origin","*");res.setHeader("Access-Control-Allow-Headers","Content-Type");res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");if(req.method==="OPTIONS")return res.sendStatus(204);next()});
app.get("/",(_,res)=>res.send("UNYIL AI ZODIAK LIVE + AI aktif"));
app.get("/health",(_,res)=>res.json({ok:true,service:"unyil-ai-zodiak",aiConfigured:!!process.env.OPENAI_API_KEY}));
app.post("/api/zodiac",async(req,res)=>{try{
 const name=String(req.body?.name||"kakak").trim().slice(0,60)||"kakak",birth=String(req.body?.birth||"").trim(),sign=String(req.body?.sign||"").trim().slice(0,30);
 if(!birth&&!sign)return res.status(400).json({error:"Isi tanggal lahir atau nama zodiak."});
 if(birth&&!/^\d{4}-\d{2}-\d{2}$/.test(birth))return res.status(400).json({error:"Format tanggal lahir tidak valid."});
 if(!process.env.OPENAI_API_KEY)return res.status(503).json({error:"AI belum diaktifkan. Tambahkan OPENAI_API_KEY pada Environment Variables hosting."});
 const input="Buat bacaan zodiak hiburan berbahasa Indonesia yang hangat, ringan, positif, dan personal untuk "+name+". "+(birth?"Tanggal lahir: "+birth+". ":"")+(sign?"Zodiak: "+sign+". ":"")+"Sajikan sekitar 100-140 kata dengan bagian Cinta, Rezeki, Karier, dan Keberuntungan, cocok dibacakan saat TikTok LIVE. Tegaskan secara ringan bahwa ini hiburan/refleksi, bukan kepastian. Hindari nasihat medis, hukum, atau investasi.";
 const r=await fetch("https://api.openai.com/v1/responses",{method:"POST",headers:{"Authorization":"Bearer "+process.env.OPENAI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-6.3-astra",store:false,input:[{role:"user",content:[{type:"input_text",text:input}]}]})});
 const data=await r.json();
 if(!r.ok){console.error("OpenAI API error",r.status,data?.error?.message||"");return res.status(502).json({error:"AI tidak bisa menjawab. Periksa API Key, saldo, dan nama model pada Environment Variables hosting."})}
 const answer=(data.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("\n").trim();
 if(!answer)return res.status(502).json({error:"AI tidak mengirimkan teks ramalan. Coba lagi."});
 res.json({ok:true,text:answer});
 }catch(e){console.error("Zodiac AI error",e);res.status(500).json({error:"Terjadi gangguan saat membuat ramalan."})}});
io.on("connection",socket=>{let live=null;socket.on("join-live",async({username}={})=>{try{if(!username)throw new Error("Username TikTok belum diisi");if(live){try{await live.disconnect()}catch{}}live=new TikTokLiveConnection(username);socket.emit("live-status",{message:"Mencoba terhubung ke LIVE @"+username+"..."});live.on(WebcastEvent.CHAT,data=>socket.emit("live-comment",{nickname:data.nickname||data.uniqueId||"penonton",comment:data.comment||""}));live.on(WebcastEvent.DISCONNECTED,()=>socket.emit("live-status",{message:"Koneksi TikTok LIVE terputus"}));await live.connect();socket.emit("live-status",{message:"Berhasil terhubung ke TikTok LIVE @"+username})}catch(e){socket.emit("live-status",{message:"Tidak dapat terhubung: "+e.message})}});socket.on("disconnect",async()=>{if(live){try{await live.disconnect()}catch{}}})});
const port=process.env.PORT||3000;server.listen(port,"0.0.0.0",()=>console.log("LIVE + AI server listening on "+port));