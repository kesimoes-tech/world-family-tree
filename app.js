const KEY='atlas-family-v1';
let people=load(),zoom=1,selected=null,editingId=null;
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function load(){try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v:[]}catch{return []}}
function save(){localStorage.setItem(KEY,JSON.stringify(people));render()}
function loc(p){const s=(p.birthPlace||'').toLowerCase();if(s.includes('são carlos'))return [690,435];if(s.includes('brotas'))return [700,415];if(s.includes('brasil'))return [700,440];if(s.includes('itália'))return [650,210];if(s.includes('portugal'))return [600,215];const key=String(p.id||p.name||'');let h=0;for(let i=0;i<key.length;i++)h=(h*31+key.charCodeAt(i))>>>0;return [480+(h%400),210+((h>>>4)%300)]}
function initials(n){return (n||'?').split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase()}
function relationLabel(r){return ({self:'Pessoa principal',father:'Pai',mother:'Mãe',grandfather:'Avô',grandmother:'Avó','great-grandparent':'Bisavô / bisavó','uncle-aunt':'Tio / tia',sibling:'Irmão / irmã',cousin:'Primo / prima',spouse:'Cônjuge',child:'Filho / filha',other:'Parente'})[r]||'Parente'}
function confidenceLabel(c){return ({reported:'Relato familiar',documented:'Documento consultado',verified:'Mais de uma fonte',hypothesis:'Hipótese a investigar'})[c]||'Não informado'}
function personById(id){return people.find(p=>p.id===id)}
function render(){
 const markers=$('#markers'),lines=$('#connections');markers.innerHTML='';lines.innerHTML='';const coords={};
 people.forEach(p=>{const [x,y]=loc(p);coords[p.id]=[x,y];const el=document.createElement('button');el.className='marker'+(selected===p.id?' selected':'');el.style.left=(x/12)+'%';el.style.top=(y/6.2)+'%';el.innerHTML='<div class="marker-dot"></div><div class="marker-card"><b>'+esc(p.name)+'</b><small>'+esc(p.birthPlace||relationLabel(p.relation))+'</small></div>';el.onclick=()=>selectPerson(p.id);markers.append(el)});
 people.forEach(p=>{if(p.relatedTo&&coords[p.id]&&coords[p.relatedTo]){const [x1,y1]=coords[p.id],[x2,y2]=coords[p.relatedTo];lines.innerHTML+='<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'"/>'}});
 $('#peopleCount').textContent=people.length+' pessoa'+(people.length===1?'':'s')+' mapeada'+(people.length===1?'':'s');
 $('#statPeople').textContent=people.length;$('#statPlaces').textContent=new Set(people.map(p=>p.birthPlace).filter(Boolean)).size;$('#statGenerations').textContent=people.length?new Set(people.map(p=>p.generation||1)).size:0;
 $('#mapHint').textContent=people.length?'Selecione um marcador para ver os detalhes.':'Adicione pessoas para revelar novas conexões.';
 const list=people.slice(0,8);$('#featuredList').innerHTML=list.length?list.map(p=>'<div class="person-row'+(selected===p.id?' chosen':'')+'" data-id="'+p.id+'"><div class="person-initial">'+initials(p.name)+'</div><div class="person-meta"><b>'+esc(p.name)+'</b><small>'+esc(relationLabel(p.relation))+' · '+esc(p.birthPlace||'local não informado')+'</small></div><span class="person-arrow">›</span></div>').join():'<div class="empty-state">Sua história começa aqui.<br><small>Adicione ou importe sua família.</small></div>';
 document.querySelectorAll('.person-row').forEach(el=>el.onclick=()=>selectPerson(el.dataset.id));
 renderDetails();renderTree();renderJourneys();updateRelationOptions();
}
function selectPerson(id){selected=id;render()}
function updateRelationOptions(){const s=$('#relatedTo');if(!s)return;const old=s.value;s.innerHTML='<option value="">Não definido</option>'+people.filter(p=>p.id!==editingId).map(p=>'<option value="'+p.id+'">'+esc(p.name)+'</option>').join();if(old&&personById(old))s.value=old}
function renderDetails(){
 const box=$('#personDetails'),p=personById(selected);
 if(!p){box.classList.add('hidden');box.innerHTML='';return}
 const ref=personById(p.relatedTo);
 const date=p.birthDate?new Date(p.birthDate+'T00:00:00').toLocaleDateString('pt-BR'):'Não informada';
 box.classList.remove('hidden');
 box.innerHTML='<div class="detail-heading"><b>FICHA DA PESSOA</b><span>'+esc(confidenceLabel(p.confidence))+'</span></div><h3>'+esc(p.name)+'</h3><div class="detail-grid"><div><small>PARENTESCO</small><b>'+esc(relationLabel(p.relation))+'</b></div><div><small>NASCIMENTO</small><b>'+esc(date)+'</b></div><div><small>LOCAL</small><b>'+esc(p.birthPlace||'Não informado')+'</b></div><div><small>REFERÊNCIA</small><b>'+esc(ref?.name||'Não definida')+'</b></div></div>'+
 (p.migration?'<p class="detail-note"><small>MIGRAÇÃO</small><br>'+esc(p.migration)+'</p>':'')+
 (p.notes?'<p class="detail-note"><small>NOTAS</small><br>'+esc(p.notes)+'</p>':'')+
 (p.source?'<p class="detail-note"><small>FONTE</small><br>'+esc(p.source)+'</p>':'')+
 '<div class="detail-actions"><button class="ghost-btn" id="editPerson">Editar</button><button class="danger-btn" id="deletePerson">Excluir</button></div>';
 $('#editPerson').onclick=()=>openModal(p.id);$('#deletePerson').onclick=()=>deletePerson(p.id);
}
function renderTree(){
 const el=$('#treeCanvas');if(!people.length){el.innerHTML='<div class="empty-state">Ainda não há pessoas na árvore. Use “Adicionar pessoa” ou importe sua ficha familiar.</div>';return}
 const self=people.find(p=>p.relation==='self')||people[0];
 const linked=people.filter(p=>p.id!==self.id);
 const groups=linked.reduce((a,p)=>{const k=p.relatedTo||'unlinked';(a[k]??=[]).push(p);return a},{});
 el.innerHTML='<div class="tree-root"><div class="tree-node root-node"><b>'+esc(self.name)+'</b><small>Pessoa principal</small></div></div>'+
 Object.entries(groups).map(([id,items])=>'<div class="tree-group"><div class="tree-connector">↓</div><div class="tree-group-title">'+esc(personById(id)?.name||'Parentesco ainda não vinculado')+'</div><div class="tree-level">'+items.map(node).join('')+'</div></div>').join('');
}
function node(p){return '<div class="tree-node"><b>'+esc(p.name)+'</b><small>'+esc(relationLabel(p.relation))+' · '+esc(p.birthDate||'data não informada')+'</small><small>'+esc(confidenceLabel(p.confidence))+'</small></div>'}
function renderJourneys(){const el=$('#journeyList'),items=people.filter(p=>p.migration);el.innerHTML=items.length?items.map(p=>'<div class="journey-item"><div class="journey-icon">↗</div><div><b>'+esc(p.name)+'</b><p>'+esc(p.migration)+'</p></div></div>').join():'<div class="empty-state">Nenhuma migração registrada ainda.<br><small>Adicione uma pessoa e informe a rota no campo “Histórico de mudança”.</small></div>'}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function openModal(id=null){
 editingId=id;const form=$('#personForm');form.reset();updateRelationOptions();const p=id?personById(id):null;
 $('#modalTitle').textContent=p?'Editar pessoa':'Adicionar pessoa';
 if(p){for(const [k,v] of Object.entries(p)){const field=form.elements.namedItem(k);if(field)field.value=v??''}}
 $('#personModal').classList.remove('hidden');
}
function closeModal(){editingId=null;$('#personModal').classList.add('hidden')}
function deletePerson(id){
 const p=personById(id);if(!p)return;
 if(!confirm('Excluir '+p.name+'? As pessoas ligadas a ela continuarão cadastradas, mas ficarão sem essa referência.'))return;
 people=people.filter(x=>x.id!==id);people.forEach(x=>{if(x.relatedTo===id)x.relatedTo=''});if(selected===id)selected=null;save();toast('Registro excluído.');
}
$('#addBtn').onclick=()=>openModal();$('#closeModal').onclick=closeModal;$('#cancelModal').onclick=closeModal;
$('#personForm').onsubmit=e=>{
 e.preventDefault();const p=Object.fromEntries(new FormData(e.target).entries());p.id=editingId||crypto.randomUUID();
 p.generation=p.relation==='self'?1:(['father','mother'].includes(p.relation)?2:(personById(p.relatedTo)?.generation||2)+1);
 if(!p.relatedTo&&p.relation!=='self')p.generation=2;
 if(editingId){const i=people.findIndex(x=>x.id===editingId);if(i>=0)people[i]={...people[i],...p}}
 else people.push(p);
 selected=p.id;save();closeModal();toast(editingId?'Registro atualizado.':'Pessoa adicionada à sua árvore.');
};
document.querySelectorAll('.nav-item[data-view]').forEach(b=>b.onclick=()=>{document.querySelectorAll('.nav-item[data-view]').forEach(x=>x.classList.toggle('active',x===b));const v=b.dataset.view;$('#exploreView').classList.toggle('hidden',v!=='explore');$('#treeView').classList.toggle('hidden',v!=='tree');$('#journeysView').classList.toggle('hidden',v!=='journeys');$('#pageTitle').textContent=({explore:'Explorar o mapa',tree:'Minha árvore',journeys:'Migrações'})[v]});
$('#viewAll').onclick=()=>document.querySelector('[data-view="tree"]').click();
$('#zoomIn').onclick=()=>setZoom(zoom+.12);$('#zoomOut').onclick=()=>setZoom(Math.max(.65,zoom-.12));$('#resetMap').onclick=()=>setZoom(1);
function setZoom(v){zoom=Math.min(1.6,v);$('#world').style.transform='scale('+zoom+')'}
$('#searchInput').oninput=e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('.marker').forEach((m,i)=>m.style.opacity=people[i].name.toLowerCase().includes(q)||(people[i].birthPlace||'').toLowerCase().includes(q)?'1':'.18')};
$('#importBtn').onclick=()=>$('#fileInput').click();
$('#fileInput').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{const data=JSON.parse(await file.text()),incoming=Array.isArray(data)?data:data.people;if(!Array.isArray(incoming))throw Error('Formato inválido');
 if(!confirm('Importar '+incoming.length+' registros? Isso substituirá a árvore atual neste navegador.'))return;
 const ids=new Set();people=incoming.map(p=>{const id=p.id||crypto.randomUUID();if(ids.has(id))throw Error('IDs repetidos');ids.add(id);return {...p,id}});
 people.forEach(p=>{if(p.relatedTo&&!ids.has(p.relatedTo))p.relatedTo=''});selected=null;save();toast('Ficha familiar importada com sucesso.');
 }catch(err){toast('Não foi possível importar: confira o arquivo JSON.')}finally{e.target.value=''}
};
$('#exportBtn').onclick=()=>{const blob=new Blob([JSON.stringify({app:'Atlas Family World',version:2,people},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='minha-arvore-familiar.json';a.click();URL.revokeObjectURL(a.href);toast('Cópia dos seus dados exportada.')};
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
render();
