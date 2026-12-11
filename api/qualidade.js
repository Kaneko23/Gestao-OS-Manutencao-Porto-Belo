'use strict';
const { createSign } = require('node:crypto');
const ranges = ['CM_Qualidade!A1:B11','CM_Qualidade_Unidades!A1:G1000','CM_Qualidade_Mensal!A1:K121','CM_Qualidade_Temas!A1:C501','CM_Qualidade_Detalhes!A1:G501'];
const labels = ['Convites operacionais enviados','Avaliações operacionais válidas','Índice de satisfação (notas 4 e 5)','Nota média (1 a 5)','Taxa de resposta','Avaliações que exigem revisão','Temas recorrentes','Ações corretivas registradas','Ações verificadas','Atualização'];
const headers = [ ['Gestão da qualidade','Resultado'], ['Unidade escolar / setor','Convites enviados','Avaliações válidas','Taxa de resposta','Nota média','Satisfação (4–5)','Requer revisão'], ['Competência','Convites enviados','Respostas da coorte','Taxa de resposta da coorte','Avaliações recebidas no mês','Nota média','Satisfação (4–5)','Requer revisão','Temas recorrentes','Ações registradas no mês','Ações verificadas no mês'], ['Tema sugerido (avaliações que exigem revisão)','Quantidade de avaliações distintas','Recorrência (2 ou mais)'], ['OS','Unidade','Data da avaliação','Nota','Temas sugeridos','Ação sugerida','Requer revisão'] ];
const integer = n => Number.isSafeInteger(n) && n >= 0;
const fraction = n => typeof n === 'number' && n >= 0 && n <= 1;
const rating = n => typeof n === 'number' && n >= 1 && n <= 5;
const clean = (v, max = 180) => typeof v === 'string' ? v.slice(0,max) : '';
function readSnapshot(valueRanges) {
  if (!Array.isArray(valueRanges) || valueRanges.length !== ranges.length) throw new Error('schema');
  const rows = valueRanges.map((r,i) => {const v=r.values; if (!Array.isArray(v) || headers[i].some((h,j)=>v[0]?.[j]!==h)) throw new Error('schema'); return v.slice(1);});
  const p = rows[0]; if (p.length!==labels.length || p.some((r,i)=>r[0]!==labels[i])) throw new Error('schema');
  const [invites,responses,satisfaction,average,responseRate,review,recurring,actions,verified,updated] = p.map(r=>r[1]);
  if (![invites,responses,review,recurring,actions,verified].every(integer) || responses>invites || review>responses || verified>actions || (responses>0&&(!fraction(satisfaction)||!rating(average))) || (invites>0&&!fraction(responseRate)) || typeof updated!=='string' || !updated.trim()) throw new Error('invalid metrics');
  if (invites>0 && Math.abs(responseRate-responses/invites)>1e-8) throw new Error('rate');
  const safeRate = v => fraction(v)?v:null, safeRating = v => rating(v)?v:null;
  const units=rows[1].filter(r=>r[0]).map(r=>{if(![r[1],r[2],r[6]].every(integer)||r[2]>r[1]||r[6]>r[2])throw new Error('units');return {name:clean(r[0]),invites:r[1],responses:r[2],rate:safeRate(r[3]),average:safeRating(r[4]),satisfaction:safeRate(r[5]),review:r[6]};});
  const monthly=rows[2].filter(r=>r[0]).map(r=>{if(!/^\d{4}-\d{2}$/.test(r[0])||![r[1],r[2],r[4],r[7],r[8],r[9],r[10]].every(integer)||r[2]>r[1]||r[7]>r[4])throw new Error('monthly');return {month:r[0],invites:r[1],cohortResponses:r[2],rate:safeRate(r[3]),responses:r[4],average:safeRating(r[5]),satisfaction:safeRate(r[6]),review:r[7],recurring:r[8],actions:r[9],verified:r[10]};});
  const themes=rows[3].filter(r=>r[0]).map(r=>{if(!integer(r[1]))throw new Error('themes');return {name:clean(r[0]),count:r[1],recurring:r[1]>=2};});
  // Only approved derived fields, no emails, response tokens, or original comments.
  const details=rows[4].filter(r=>r[0]).map(r=>{if(!/^#\d+$/.test(r[0])||!Number.isInteger(r[3])||!rating(r[3]))throw new Error('details');return {os:r[0],unit:clean(r[1]),date:clean(r[2],40),rating:r[3],themes:clean(r[4],300),action:clean(r[5],300),review:r[6]==='SIM'};});
  if(units.reduce((s,r)=>s+r.invites,0)!==invites || units.reduce((s,r)=>s+r.responses,0)!==responses || monthly.reduce((s,r)=>s+r.responses,0)!==responses)throw new Error('incomplete snapshot');
  return {summary:{invites,responses,satisfaction:responses?satisfaction:null,average:responses?average:null,responseRate:invites?responseRate:null,review,recurring,actions,verified,updated},units,monthly,themes,details,detailsLimited:details.length<responses};
}
function settings(env) {
  const base=env.QUALITY_SUPABASE_URL || '', key=env.QUALITY_SUPABASE_ANON_KEY || '';
  const ids=(env.QUALITY_ALLOWED_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean);
  const sheet=env.QUALITY_SHEET_ID||'', email=env.QUALITY_GOOGLE_CLIENT_EMAIL||'', privateKey=(env.QUALITY_GOOGLE_PRIVATE_KEY||'').replace(/\\n/g,'\n');
  if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)||!key||!ids.length||ids.some(x=>!/^\w{8}-\w{4}-\w{4}-\w{4}-\w{12}$/.test(x))||!/^[-\w]+$/.test(sheet)||!email.endsWith('.gserviceaccount.com')||!privateKey.includes('PRIVATE KEY'))return null;
  return {base,key,ids,sheet,email,privateKey};
}
async function requestJson(fetcher,url,options) {
  const r=await fetcher(url,{...options,signal:AbortSignal.timeout(6500),redirect:'error'});
  if(!r.ok) {const e=new Error('upstream');e.status=r.status;throw e;}
  return r.json();
}
function makeAssertion(cfg, now=Math.floor(Date.now()/1000)) {
  const enc=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const unsigned=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:cfg.email,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+600});
  return unsigned+'.'+createSign('RSA-SHA256').update(unsigned).end().sign(cfg.privateKey).toString('base64url');
}
function createHandler(env=process.env,fetcher=globalThis.fetch) {
  return async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('Vary','Authorization');res.setHeader('X-Content-Type-Options','nosniff');
    const send=(status,obj)=>res.status(status).json(obj);
    if(req.method!=='GET'){res.setHeader('Allow','GET');return send(405,{error:'METHOD'});}
    const auth=req.headers?.authorization||'';if(!/^Bearer [A-Za-z0-9._-]+$/.test(auth)||auth.length>8192)return send(401,{error:'AUTH'});
    const cfg=settings(env);if(!cfg)return send(503,{error:'NOT_CONFIGURED'});
    let user;try{user=await requestJson(fetcher,cfg.base+'/auth/v1/user',{headers:{apikey:cfg.key,Authorization:auth}});}catch(e){return send(e.status===401||e.status===403?401:503,{error:'AUTH_UNAVAILABLE'});}
    if(!user?.id||!cfg.ids.includes(user.id))return send(403,{error:'FORBIDDEN'});
    try{
      const token=await requestJson(fetcher,'https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:makeAssertion(cfg)})});
      if(!token.access_token)throw new Error('token');
      const qs=new URLSearchParams({valueRenderOption:'UNFORMATTED_VALUE',dateTimeRenderOption:'FORMATTED_STRING'});ranges.forEach(r=>qs.append('ranges',r));
      const data=await requestJson(fetcher,'https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(cfg.sheet)+'/values:batchGet?'+qs,{headers:{Authorization:'Bearer '+token.access_token}});
      return send(200,readSnapshot(data.valueRanges));
    }catch(_){return send(503,{error:'DATA_UNAVAILABLE'});}
  };
}
module.exports=createHandler();module.exports.createHandler=createHandler;module.exports.readSnapshot=readSnapshot;module.exports.settings=settings;
