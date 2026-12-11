/* Central de Qualidade: leitura autenticada, sem armazenamento local. */
'use strict';
function CQPortal_mount(root, options) {
  if (!root) return;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=String(text);if(cls)n.className=cls;return n;};
  const add=(p,...nodes)=>{nodes.forEach(n=>p.appendChild(n));return p;};
  const pct=v=>typeof v==='number'?new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1}).format(v):'Sem dados';
  const num=v=>typeof v==='number'?new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(v):'Sem dados';
  const card=el('section',null,'card');card.style.marginTop='20px';
  const header=el('div',null,'card-header');add(header,el('h3','Central de Qualidade e Satisfação'));
  const refresh=el('button','Atualizar','btn btn-outline btn-sm');refresh.type='button';header.appendChild(refresh);
  const body=el('div',null,'card-body');const status=el('p','Carregando indicadores…');status.setAttribute('role','status');add(card,header,body);root.replaceChildren(card);
  const table=(title,cols,rows)=>{
    const section=el('section');section.style.marginTop='20px';add(section,el('h4',title));
    if(!rows.length){add(section,el('p','Nenhum registro disponível.'));return section;}
    const wrap=el('div');wrap.style.overflowX='auto';const t=el('table',null,'data-table');t.style.width='100%';const th=el('thead'),tr=el('tr');cols.forEach(x=>{const c=el('th',x);c.scope='col';add(tr,c);});add(th,tr);add(t,th);
    const tb=el('tbody');rows.forEach(r=>{const row=el('tr');r.forEach(x=>add(row,el('td',x)));add(tb,row);});add(t,tb);add(wrap,t);add(section,wrap);return section;
  };
  let request=0;
  async function load(){
    const current=++request;body.replaceChildren(status);status.textContent='Carregando indicadores…';refresh.disabled=true;
    if(options.demo){status.textContent='Modo demonstração: não consulta dados institucionais.';refresh.disabled=true;return;}
    const stillHere=()=>root.isConnected&&current===request&&options.isCurrent();
    try{
      const token=await options.getToken();if(!stillHere())return;if(!token)throw new Error('AUTH');
      const response=await fetch('/api/qualidade',{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(20000),credentials:'same-origin'});
      if(!stillHere())return;if(!response.ok){const p=await response.json().catch(()=>({}));throw new Error(p.error||'DATA_UNAVAILABLE');}
      const {summary:s,units,monthly,themes,details,detailsLimited}=await response.json();if(!stillHere())return;
      const grid=el('div',null,'stats-grid');
      const metrics=[['Nota média',s.average===null?'Sem avaliações':num(s.average)+' / 5'],['Índice de satisfação',s.satisfaction===null?'Sem avaliações':pct(s.satisfaction)],['Convites enviados',num(s.invites)],['Taxa de resposta',pct(s.responseRate)],['Avaliações válidas',num(s.responses)],['Exigem revisão',num(s.review)],['Ações registradas',num(s.actions)],['Ações verificadas',num(s.verified)]];
      metrics.forEach(([label,value])=>{const info=el('div',null,'stat-info');add(info,el('div',value,'stat-value'),el('div',label,'stat-label'));add(grid,add(el('div',null,'stat-card'),info));});
      status.textContent='Fonte: Central de Qualidade. Última atualização registrada: '+s.updated+' (horário de Brasília). Convites enviados não comprovam entrega.';
      add(body,grid,table('Satisfação por unidade escolar',['Unidade','Convites','Respostas','Nota média','Satisfação','Revisão'],units.map(r=>[r.name,r.invites,r.responses,num(r.average),pct(r.satisfaction),r.review])),table('Evolução mensal',['Mês','Convites','Respostas da coorte','Taxa da coorte','Respostas no mês','Nota média','Satisfação','Revisão','Ações','Verificadas'],monthly.map(r=>[r.month,r.invites,r.cohortResponses,pct(r.rate),r.responses,num(r.average),pct(r.satisfaction),r.review,r.actions,r.verified])),table('Temas sugeridos e recorrências',['Tema','Avaliações','Recorrência'],themes.map(r=>[r.name,r.count,r.recurring?'Sim':'Não'])),table('Avaliações e ações sugeridas',['OS','Unidade','Data','Nota','Temas','Ação sugerida','Revisão'],details.map(r=>[r.os,r.unit,r.date,r.rating,r.themes,r.action,r.review?'Sim':'Não'])));
      if(detailsLimited)add(body,el('p','Detalhamento limitado; consulte a base institucional para os registros restantes.'));
    }catch(e){if(stillHere())status.textContent=e.message==='FORBIDDEN'?'Acesso restrito a gestores autorizados.':e.message==='NOT_CONFIGURED'?'Integração de qualidade ainda não configurada. Nenhum indicador fictício exibido.':e.message==='AUTH'?'Sessão não disponível. Entre novamente.':'Não foi possível consultar os indicadores. Tente novamente.';}
    finally{if(stillHere())refresh.disabled=false;}
  }
  refresh.addEventListener('click',load);void load();
}
