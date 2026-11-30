// Geração auditável de dados agregados do Painel de Matrículas ETI.
// Node.js, sem dependências. O XLSX é convertido previamente para array JSON.
// Uso: node gerar-dados.cjs ../../index.html ../dados/2026-11-30-escolarizacao.json ../dados/2026-11-30-alternativa.json 2026-11-30 saida.json
'use strict';
const fs=require('fs');
function generate(previous,baseInput,alternativeInput,date,names){
 const D=JSON.parse(previous.match(/<script id="public-data" type="application\/json">(.*?)<\/script>/s)[1]);
 const INITIAL={headers:baseInput[0],masterSchools:D.schools.map(x=>({...x,inep:x.inepCadastro||x.inep})),initialHistory:D.history};
 const num=x=>Number.isFinite(Number(x))?Number(x):0;
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]+/g,' ').trim();
 const getHistory=()=>INITIAL.initialHistory;
 const lastFiles=names;
 const HISTORY_FIELDS=['ef1T','ef1E','ef2T','ef2E','eptT','eptE','emT','emE','totalT','totalE'];
 let baseRows=validateMap(baseInput).filter(r=>r[10]>0),jornadaRows=validateMap(alternativeInput).filter(r=>norm(r[8])==='JORNADA AMPLIADA'&&r[10]>0);
function isEPTRow(r){const c=norm(r[8]);return c==='ENSINO MEDIO INTEGRADO'||c==='ENSINO MEDIO CONCOMITANTE INTERCOMPLEMENTAR'||c==='TECNICO CONCOMITANTE'}
function turmaKey(r){return String(r[0]).trim()+'|'+String(r[6]).trim().toLocaleUpperCase('pt-BR')}
function uniqueTurmas(rows){return new Set(rows.map(turmaKey)).size}
function aggregateRows(rows){
 const positive=rows.filter(r=>num(r[10])>0),metrics={};
 const pair=rs=>({t:uniqueTurmas(rs),e:rs.reduce((a,r)=>a+num(r[10]),0)});
 const groups=new Map();for(const r of positive){const key=turmaKey(r);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);const k=classifyNetwork(r);if(!metrics[k])metrics[k]=[];metrics[k].push(r)}
 for(const k of Object.keys(metrics))metrics[k]=pair(metrics[k]);
 const category=prefixes=>pair(positive.filter(r=>prefixes.some(k=>classifyNetwork(r).startsWith(k))));
 const ef1=category(['EF1_']),ef2=category(['EF2_']),ept=category(['EPT_']),em=category(['EM_','EPT_']),total=pair(positive);
 const capacidade=positive.reduce((a,r)=>a+num(r[11]),0),multisseriadas=[...groups.values()].filter(rs=>new Set(rs.map(r=>norm(r[7])+'|'+norm(r[8]))).size>1).length;
 return {metrics,ef1,ef2,ept,em,total,cursando:total.e,capacidade,disponivel:Math.max(0,capacidade-total.e),ocupacao:capacidade?100*total.e/capacidade:0,multisseriadas,registros:positive.length};
}
function classifyNetwork(r){
 const s=norm(r[7]),c=norm(r[8]);
 if(isEPTRow(r)){const n=s.match(/^([123])\b/);return n?'EPT_'+n[1]:'UNKNOWN'}
 for(const n of [4,5,6,7,8,9])if(s===n+' ANO')return (n<6?'EF1_':'EF2_')+n;
 if(c==='ENSINO FUNDAMENTAL ANOS FINAIS CICLO SEQUENCIAL DE CORRECAO DE FLUXO II')return 'EF2_FLOW';
 if(c==='ENSINO MEDIO CICLO SEQUENCIAL DE CORRECAO DE FLUXO III')return 'EM_FLOW';
 for(const n of [1,2,3])if(s===n+' SERIE')return 'EM_'+n;
 return 'OUTRAS';
}
function calcSnapshot(rows=baseRows){
 const r=aggregateRows(rows.filter(isIntegral));
 return {ef1T:r.ef1.t,ef1E:r.ef1.e,ef2T:r.ef2.t,ef2E:r.ef2.e,eptT:r.ept.t,eptE:r.ept.e,emT:r.em.t,emE:r.em.e,totalT:r.total.t,totalE:r.total.e,multisseriadas:r.multisseriadas,registros:r.registros};
}
function buildSchools(){
 const byId=new Map(),byName=new Map(),groups=new Map();
 for(const m of INITIAL.masterSchools){const a={...m,currentInep:m.inep,found:false,isNew:false};byId.set(String(m.inep),a);byName.set(norm(m.escola)+'|'+norm(m.municipio),a);groups.set(a,[])}
 for(const r of baseRows.filter(isIntegral)){
  const id=String(r[0]);let a=byId.get(id)||byName.get(norm(r[3])+'|'+norm(r[2]));
  if(!a){a={ordem:'+',inep:id,currentInep:id,implantacao:'',programa:'',cargaHoraria:'',isNew:true};byId.set(id,a);groups.set(a,[])}
  a.currentInep=id;a.sre=r[1];a.municipio=r[2];a.escola=r[3];a.classificacao=r[4];a.found=true;groups.get(a).push(r);
 }
 for(const [a,rows] of groups){Object.assign(a,aggregateRows(rows));a._curs=a.cursando;a._cap=a.capacidade;a.ocup=a.ocupacao;a.etapas=[a.ef1.e?'EF1':'',a.ef2.e?'EF2':'',a.em.e?'EM':''].filter(Boolean).join(' + ')||'—'}
 return [...groups.keys()].sort((a,b)=>(Number(a.ordem)||9999)-(Number(b.ordem)||9999)||String(a.escola).localeCompare(String(b.escola),'pt-BR'));
}
function calcNetwork(){const a=aggregateRows(baseRows),i=aggregateRows(baseRows.filter(isIntegral));return {totalStudents:a.total.e,totalCap:a.capacidade,schools:new Set(baseRows.map(r=>String(r[0]))).size,intStudents:i.total.e,intCap:i.capacidade,intSchools:new Set(baseRows.filter(isIntegral).map(r=>String(r[0]))).size,intRows:i.total.t,turmas:a.total.t,multisseriadas:a.multisseriadas,integralMultisseriadas:i.multisseriadas}}
function buildNetworkSchools(rows,referenceSchools){
 const refs=new Map(referenceSchools.map(x=>[String(x.inep),x])),schools=new Map();
 for(const r of rows){const id=String(r[0]);if(!schools.has(id))schools.set(id,[]);schools.get(id).push(r)}
 return [...schools.entries()].map(([inep,rs])=>{const r=rs[0],ref=refs.get(inep)||{},turns=[...new Set(rs.map(r=>r[9]))];return {inep,sre:r[1],municipio:r[2],escola:r[3],implantacao:ref.implantacao||'',programa:ref.programa||'',turnos:turns.map(turno=>{const rr=rs.filter(r=>r[9]===turno);return {turno,...aggregateRows(rr),etapas:[...new Set(rr.map(r=>r[8]))]}})}}).sort((a,b)=>a.sre.localeCompare(b.sre,'pt-BR')||a.municipio.localeCompare(b.municipio,'pt-BR')||a.escola.localeCompare(b.escola,'pt-BR'));
}
function validateHistoryTotals(h){
 for(const x of h){if(!validHistoryEntry(x)||x.totalE!==x.ef1E+x.ef2E+x.emE||x.eptE>x.emE||x.eptT>x.emT||x.totalT!==x.ef1T+x.ef2T+x.emT)throw Error('Histórico inconsistente em '+x.date+': confira EF1, EF2 e EM (EPT já incluída no EM).')}
 return h;
}

function isIntegral(r){return norm(r[9])==='INTEGRAL'}
function classify(r){if(!isIntegral(r))return null;const k=classifyNetwork(r);return k==='OUTRAS'?'UNKNOWN':k}
function detailBlank(){return {t:0,e:0}}
function calcJornada(){return{students:jornadaRows.reduce((a,r)=>a+num(r[10]),0),capacity:jornadaRows.reduce((a,r)=>a+num(r[11]),0),schools:new Set(jornadaRows.map(r=>String(r[0]))).size,turmas:jornadaRows.length}}
function regionalSummary(schools){const map=new Map();for(const a of schools.filter(x=>x.total.e>0)){const k=a.sre||'SEM SRE';if(!map.has(k))map.set(k,{sre:k,schools:0,t:0,e:0,cap:0});let x=map.get(k);x.schools++;x.t+=a.total.t;x.e+=a.total.e;x.cap+=a._cap||0;}const jmap=new Map();for(const r of jornadaRows){const k=r[1]||'SEM SRE';jmap.set(k,(jmap.get(k)||0)+num(r[10]));}return [...map.values()].map(x=>({...x,j:jmap.get(x.sre)||0,occ:x.cap?100*x.e/x.cap:0})).sort((a,b)=>b.e-a.e)}
function eptRows(){return baseRows.filter(r=>isIntegral(r)&&isEPTRow(r)).sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'pt-BR')||String(a[2]).localeCompare(String(b[2]),'pt-BR')||String(a[3]).localeCompare(String(b[3]),'pt-BR')||String(a[6]).localeCompare(String(b[6]),'pt-BR'))}
function validHistoryEntry(x){return x&&typeof x.date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&!isNaN(Date.parse(x.date))&&new Date(x.date).toISOString().slice(0,10)===x.date&&HISTORY_FIELDS.every(k=>Number.isSafeInteger(x[k])&&x[k]>=0)}
function validateMap(rows){
 const expected=INITIAL.headers.map(norm),got=(rows[0]||[]).slice(0,13).map(norm);
 if(expected.some((x,i)=>i===8?!['COMPOSICAO','ETAPA DE ENSINO'].includes(got[i]):x!==got[i]))throw Error('Cabeçalhos diferentes do Mapa de Turmas esperado.');
 const result=[],seen=new Map();
 rows.slice(1).forEach((source,index)=>{
  if(!source.some(v=>v!==''&&v!=null))return;
  const r=Array.from({length:13},(_,i)=>source[i]??''),line=index+2;
  for(const i of [0,6,7,8,9])if(!String(r[i]).trim())throw Error(`Linha ${line}: ${INITIAL.headers[i]} não preenchido.`);
  for(const i of [10,11,12]){
   const value=r[i],n=Number(value);
   if(String(value).trim()===''||!Number.isSafeInteger(n)||(i!==12&&n<0))throw Error(`Linha ${line}: ${INITIAL.headers[i]} deve conter um número inteiro válido${i!==12?' maior ou igual a zero':''}.`);
   r[i]=n;
  }
  const key=JSON.stringify([0,6,7,8,9].map(i=>String(r[i]).normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR')));
  if(seen.has(key))throw Error(`Turma repetida nas linhas ${seen.get(key)} e ${line}: ${r[3]} / ${r[6]} / ${r[9]}.`);
  seen.set(key,line);result.push(r);
 });
 return result;
}
function assertClassified(rows){
 const unknown=rows.filter(r=>num(r[10])>0&&isIntegral(r)&&classify(r)==='UNKNOWN');
 if(unknown.length){const r=unknown[0];throw Error(`${unknown.length} turma(s) integral(is) com série/etapa não reconhecida: ${r[3]} / ${r[6]} / ${r[7]} / ${r[8]}. Revise a classificação antes de publicar.`)}
}
function buildPublicDataForExport(date){
  validateMap([INITIAL.headers,...baseRows]);validateMap([INITIAL.headers,...jornadaRows]);assertClassified(baseRows);
  const n=calcNetwork(), s=calcSnapshot(), j=calcJornada(), schools=buildSchools().filter(x=>x.total.e>0);
  const regs=regionalSummary(schools).map(x=>({sre:x.sre,escolas:x.schools,turmas:x.t,estudantes:x.e,capacidade:x.cap,jornada:x.j,ocupacao:+x.occ.toFixed(2)}));
  const pubSchools=schools.map(x=>({ordem:x.ordem,sre:x.sre,municipio:x.municipio,inep:x.currentInep,inepCadastro:x.inep,escola:x.escola,implantacao:x.implantacao,programa:x.programa,classificacao:x.classificacao,cargaHoraria:x.cargaHoraria,isNew:x.isNew,found:x.found,multisseriadas:x.multisseriadas,registros:x.registros,etapas:x.etapas,metrics:x.metrics,ef1:x.ef1,ef2:x.ef2,ept:x.ept,em:x.em,total:x.total,cursando:x._curs||0,capacidade:x._cap||0,disponivel:Math.max(0,(x._cap||0)-(x._curs||0)),ocupacao:+x.ocup.toFixed(2)}));
  const ept=eptRows().map(r=>({sre:r[1]||'',municipio:r[2]||'',inep:String(r[0]??''),escola:r[3]||'',turma:r[6]||'',serie:r[7]||'',composicao:r[8]||'',turno:r[9]||'',cursando:num(r[10]),capacidade:num(r[11]),disponivel:num(r[12])}));
  const jm=new Map(); for(const r of jornadaRows){const key=String(r[0]??'')+'|'+String(r[3]??'');if(!jm.has(key))jm.set(key,{inep:String(r[0]??''),sre:r[1]||'',municipio:r[2]||'',escola:r[3]||'',turmas:0,estudantes:0,capacidade:0,modelos:{},turmasDetalhadas:[]});const x=jm.get(key);x.turmas++;x.estudantes+=num(r[10]);x.capacidade+=num(r[11]);const mdl=r[7]||r[6]||'Sem modelo';x.turmasDetalhadas.push({turma:r[6]||'',modelo:mdl,turno:r[9]||'',estudantes:num(r[10]),capacidade:num(r[11]),disponivel:num(r[12]),ocupacao:num(r[11])?+(100*num(r[10])/num(r[11])).toFixed(2):0});if(!x.modelos[mdl])x.modelos[mdl]={turmas:0,estudantes:0};x.modelos[mdl].turmas++;x.modelos[mdl].estudantes+=num(r[10]);}
  const js=[...jm.values()].map(x=>({...x,ocupacao:x.capacidade?+(100*x.estudantes/x.capacidade).toFixed(2):0,modelos:Object.entries(x.modelos).map(([modelo,v])=>({modelo,...v}))})).sort((a,b)=>String(a.sre).localeCompare(String(b.sre),'pt-BR')||String(a.municipio).localeCompare(String(b.municipio),'pt-BR')||String(a.escola).localeCompare(String(b.escola),'pt-BR'));
  const h=getHistory().filter(x=>x.date!==date);h.push({date,label:'Mapa de Turmas',...s,sources:[...lastFiles],turmaMethod:'INEP + código da turma; somente linhas com matrículas positivas'});h.sort((a,b)=>a.date.localeCompare(b.date));validateHistoryTotals(h);
  const unknown=baseRows.filter(r=>isIntegral(r)&&classify(r)==='UNKNOWN');
  return {version:'3.1.0',networkSchools:buildNetworkSchools(baseRows,pubSchools),updatedAt:date,network:{estudantes:n.totalStudents,capacidade:n.totalCap,escolas:n.schools,integralEstudantes:n.intStudents,integralCapacidade:n.intCap,integralEscolas:n.intSchools,integralTurmas:n.intRows,turmas:n.turmas,multisseriadas:n.multisseriadas,integralMultisseriadas:n.integralMultisseriadas},snapshot:s,jornada:{estudantes:j.students,capacidade:j.capacity,escolas:j.schools,turmas:j.turmas},schools:pubSchools,regionals:regs,eptRows:ept,jornadaSchools:js,history:h,validation:{unknownTurmas:unknown.length,unknownEstudantes:unknown.reduce((a,r)=>a+num(r[10]),0),unknown:[]},methodology:{integral:'Turmas cujo campo Turno é “Integral”.',ef1:'4º e 5º ano.',ef2:'6º ao 9º ano e ciclo sequencial de correção de fluxo II.',em:'1ª, 2ª e 3ª série, EPT integrado e ciclo sequencial de correção de fluxo III.',ept:'Campo Etapa de Ensino: Ensino Médio Integrado ou Ensino Médio Concomitante Intercomplementar. A série distribui as matrículas por ano.',privacy:'O painel público contém dados consolidados por escola/turma e não publica nomes, CPFs ou matrículas individuais de estudantes.'}};
}

 return buildPublicDataForExport(date);
}
module.exports={generate};
if(require.main===module){
 const [previous,base,alternative,date,output]=process.argv.slice(2);
 if(!output)throw Error('Uso: node gerar-dados.cjs index.html escolarizacao.json alternativa.json AAAA-MM-DD saida.json');
 const rows=generate(fs.readFileSync(previous,'utf8'),JSON.parse(fs.readFileSync(base,'utf8')),JSON.parse(fs.readFileSync(alternative,'utf8')),date,['MapaDeTurmasEscolarizacao (6).xlsx','MapaDeTurmasAlternativa (4).xlsx']);
 fs.writeFileSync(output,JSON.stringify(rows));
}
