const PRODUCT_KEY = "catalog/products.json";
const COOKIE = "mega_admin";
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const ALLOWED = new Set(["image/jpeg","image/png","image/webp","image/avif"]);
function json(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}})}
function b64(bytes){let s="";for(const b of new Uint8Array(bytes))s+=String.fromCharCode(b);return btoa(s).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_")}
async function signature(secret,value){const key=await crypto.subtle.importKey("raw",new TextEncoder().encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);return b64(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(value)))}
function cookieValue(req){const c=req.headers.get("Cookie")||"";const m=c.match(new RegExp("(?:^|;\\s*)"+COOKIE+"=([^;]+)"));return m?m[1]:""}
async function authorized(req,env){if(!env.ADMIN_PASSWORD)return false;const raw=cookieValue(req);const [ts,sig]=raw.split(".");if(!ts||!sig||Date.now()-Number(ts)>12*60*60*1000||Number(ts)>Date.now())return false;return sig===await signature(env.ADMIN_PASSWORD,ts)}
async function readProducts(env){const o=await env.PRODUCTS_BUCKET.get(PRODUCT_KEY);if(!o)return [];try{return await o.json()}catch{return []}}
async function writeProducts(env,products){await env.PRODUCTS_BUCKET.put(PRODUCT_KEY,JSON.stringify(products),{httpMetadata:{contentType:"application/json"}})}
function safeName(s){return String(s||"").trim().slice(0,90)}
function ext(type){return ({ "image/jpeg":"jpg","image/png":"png","image/webp":"webp","image/avif":"avif"})[type]||"img"}
export default {async fetch(req,env){
 const url=new URL(req.url),path=url.pathname;
 if(path==="/api/login"&&req.method==="POST"){if(!env.ADMIN_PASSWORD)return json({error:"Admin password secret is not configured."},503);let body={};try{body=await req.json()}catch{}if(body.password!==env.ADMIN_PASSWORD)return json({error:"Incorrect password."},401);const ts=String(Date.now()),sig=await signature(env.ADMIN_PASSWORD,ts);return json({ok:true},{headers:{"set-cookie":COOKIE+"="+ts+"."+sig+"; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200"}})}
 if(path==="/api/logout"&&req.method==="POST")return json({ok:true},{headers:{"set-cookie":COOKIE+"=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0"}});
 if(path==="/api/session"&&req.method==="GET")return json({authenticated:await authorized(req,env)});
 if(path==="/api/products"&&req.method==="GET"){const products=await readProducts(env);return json({products:products.map(p=>({...p,images:p.images.map(i=>({...i,url:"/media/"+encodeURIComponent(i.key)}))}))},{headers:{"cache-control":"public, max-age=30"}})}
 if(path.startsWith("/media/")&&req.method==="GET"){const key=decodeURIComponent(path.slice(7));if(!key.startsWith("products/"))return new Response("Not found",{status:404});const obj=await env.PRODUCTS_BUCKET.get(key);if(!obj)return new Response("Not found",{status:404});const h=new Headers();obj.writeHttpMetadata(h);h.set("etag",obj.httpEtag);h.set("cache-control","public, max-age=31536000, immutable");return new Response(obj.body,{headers:h})}
 if(path==="/api/products"&&req.method==="POST"){if(!await authorized(req,env))return json({error:"Please sign in again."},401);const form=await req.formData(),name=safeName(form.get("name")),category=String(form.get("category")||"");const allowedCats=["Women","Men","Kids & Toys","Footwear","Watches","Perfumes","Kitchen & Home","Daily Needs"];if(!name||!allowedCats.includes(category))return json({error:"Enter a product name and valid category."},400);const files=form.getAll("photos").filter(x=>x instanceof File&&x.size>0);if(!files.length)return json({error:"Choose at least one photo."},400);if(files.length>12)return json({error:"Upload up to 12 photos per product."},400);for(const f of files)if(!ALLOWED.has(f.type)||f.size>MAX_IMAGE_BYTES)return json({error:"Use JPG, PNG, WEBP or AVIF images up to 8 MB each."},400);
 const id=crypto.randomUUID(),images=[];for(let n=0;n<files.length;n++){const f=files[n],key="products/"+id+"-"+(n+1)+"."+ext(f.type);await env.PRODUCTS_BUCKET.put(key,await f.arrayBuffer(),{httpMetadata:{contentType:f.type}});images.push({key})}
 const products=await readProducts(env);products.unshift({id,name,category,images,createdAt:new Date().toISOString()});await writeProducts(env,products);return json({ok:true,product:{id,name,category,images:images.map(i=>({...i,url:"/media/"+encodeURIComponent(i.key)}))}},201)}
 if(path.startsWith("/api/products/")&&req.method==="DELETE"){if(!await authorized(req,env))return json({error:"Please sign in again."},401);const id=decodeURIComponent(path.slice("/api/products/".length));const products=await readProducts(env),p=products.find(x=>x.id===id);if(!p)return json({error:"Product not found."},404);for(const i of p.images||[])await env.PRODUCTS_BUCKET.delete(i.key);await writeProducts(env,products.filter(x=>x.id!==id));return json({ok:true})}
 if(path==="/admin"||path==="/admin/")return env.ASSETS.fetch(new Request(new URL("/admin.html",url),req));
 return env.ASSETS.fetch(req);
}};
