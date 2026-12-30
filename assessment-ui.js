(function(){
'use strict';
const D=globalThis.ASSESSMENT_DATA;
const Flow=globalThis.MunjidFlow;
const I=D.inventory;
const CATS=Object.fromEntries(D.cats.map(([id,name])=>[id,name]));
const SHORT={res:'نتائج العمل',admin:'الإدارة والقرارات',flow:'المهام والمسؤوليات',people:'الفريق وبيئة العمل',hr:'الموظّفون والتطوّع',client:'العملاء والمستفيدون',money:'المال والتجهيزات',data:'المعلومات والأنظمة',future:'النموّ واستمرار العمل'};
const EXAMPLES=Object.fromEntries(D.cats.map(([id,,example])=>[id,example]));
const strengthIds=D.strengthAreas.map(([id])=>id);
const AR_DIGITS='٠١٢٣٤٥٦٧٨٩';
const ar=n=>String(n).replace(/[0-9]/g,d=>AR_DIGITS[+d]);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function draft(){return {answer:[],parked:[],skipped:[],text:'',axes:[],page:-1,expand:false}}
const state={history:[],ui:draft(),query:'',error:'',focus:true,scroll:false,editing:null,review:false};

function currentModel(){return Flow.read(state.history)}
function resetUi(){state.ui=draft();state.query='';state.error='';state.review=false}
function newScreen(){
 state.card=null;state.legend=false;state.examples=false;
 state.error='';state.query='';state.review=false;
 state.focus=true;state.scroll=true;render();
}
function restoreStep(index){
 const step=state.history[index];
 if(!step)return;
 const {answer,parked,text,skipped=[],expand=false,axes=[],page=-1}=step.draft||step;
 state.history=state.history.slice(0,index);
 state.ui={...draft(),answer,parked,text,skipped,expand,axes,page};
 newScreen();
}
function sameResponse(a,b){
 const sameSet=(x=[],y=[])=>x.length===y.length&&x.every(v=>y.includes(v));
 return a.id===b.id&&a.defer===b.defer&&a.text===b.text&&!!a.expand===!!b.expand&&!!a.study===!!b.study&&
  sameSet(a.answer,b.answer)&&sameSet(a.parked,b.parked)&&sameSet(a.skipped,b.skipped);
}
function tag(text,on){return '<span class="tag'+(on?' on':'')+'">'+esc(text)+'</span>'}

function optionHTML(q,id,label){
 const multi=q.multi,selected=state.ui.answer.includes(id);
 const solo=q.key==='start'&&id==='focus'?'<small>يشمل أيضًا خطرًا محدّدًا تخشون حدوثه.</small>':
  q.solo?.includes(id)&&!q.menu&&q.key!=='strength'?'<small>تُختار بمفردها</small>':'';
 return '<button type="button" class="opt'+(multi?' multi':'')+(selected?' checked':'')+'" data-action="toggle-opt" data-id="'+esc(id)+'" aria-pressed="'+(selected?'true':'false')+'"><span>'+esc(label)+solo+'</span></button>';
}

function skippedStrengths(){
 return state.ui.answer.includes('7')?strengthIds:state.ui.skipped;
}
function renderStrengths(q){
 const {answer}=state.ui,skipped=skippedStrengths();
 const allSkipped=skipped.length===strengthIds.length;
 const rows=D.strengthAreas.map(([id,,label])=>{
   const off=skipped.includes(id);
   return '<div class="strength-row'+(off?' skipped':'')+'">'+optionHTML(q,id,label)+
    '<button type="button" class="skip-strength" data-action="skip-strength" data-id="'+id+'" aria-pressed="'+off+'" aria-label="'+(off?'إعادة تقييم ':'تجاوز ')+esc(label)+'">'+(off?'إعادة':'تجاوز')+'</button></div>';
 }).join('');
 const all=strengthIds.every(id=>answer.includes(id)||skipped.includes(id));
 const others=q.a.filter(([id])=>!strengthIds.includes(id)).map(([id,label])=>optionHTML(q,id,
   id==='none'&&skipped.length&&!allSkipped?D.remainingStrengths:label)).join('');
 const assessed=Flow.strengthProfile(answer,skipped);
 const status=answer.length?['يسير جيدًا '+ar(assessed.good.length),'للتحسين '+ar(assessed.improve.length),'متجاوز '+ar(assessed.unknown.length)].join(' · '):'';
 return '<div class="strength-tools"><span class="hint" role="status">'+status+'</span>'+
  '<button class="btn-link" type="button" data-action="all-strengths">'+(allSkipped?'إعادة الجوانب':all?'إلغاء التحديد':skipped.length?'تحديد الباقي':'تحديد الكل')+'</button></div>'+
  '<div class="strength-list">'+rows+'</div><div class="options strength-other">'+others+'</div>';
}

function axisItems(q,cat){return q.a.filter(([id])=>I[id]?.cat===cat)}
function currentAxis(){return state.ui.axes[state.ui.page]}
function renderMenu(q){
 const cat=currentAxis();
 if(cat){
   const items=axisItems(q,cat);
   return '<div class="options'+(items.length>4?' two-col':'')+'">'+items.map(([id,l])=>optionHTML(q,id,l)).join('')+'</div>';
 }
 return '<div class="topic-search"><label class="visually-hidden" for="topic-search">البحث في الموضوعات بكلمة دون تفاصيل خاصة</label>'+
  '<input id="topic-search" type="search" maxlength="70" autocomplete="off" spellcheck="false" aria-controls="topic-results" placeholder="أو ابحثوا بكلمة، مثل الموافقات" value="'+esc(state.query)+'"></div>'+
  '<div id="topic-results">'+menuResults(q)+'<!-- end-topic-results --></div>';
}
function menuResults(q){
 if(state.query.trim()){
  const hits=Flow.findTopics(q,state.query);
  const matches=hits.length?hits.map(({id,label})=>optionHTML(q,id,label)).join(''):
    q.a.filter(([id])=>['uncertain','extra'].includes(id)).map(([id,label])=>optionHTML(q,id,label)).join('');
  return '<div class="between"><p class="hint" role="status">'+(hits.length?'موضوعات مطابقة · '+ar(hits.length):'لم نجد موضوعًا مطابقًا. جرّبوا كلمة واحدة أو ارجعوا للمحاور.')+'</p>'+
    '<button type="button" class="btn-link" data-action="clear-search">عرض المحاور</button></div>'+
    '<div class="options two-col">'+matches+'</div>';
 }
 const cells=D.generalAnchor.filter(cat=>axisItems(q,cat).length).map(cat=>{
   const on=state.ui.axes.includes(cat),count=state.ui.answer.filter(id=>I[id]?.cat===cat).length;
   return '<button type="button" class="opt multi axis-opt'+(on?' checked':'')+'" data-action="toggle-axis" data-id="'+cat+'" aria-pressed="'+on+'">'+
    '<span>'+esc(SHORT[cat])+'<small'+(state.examples?'':' hidden')+'>'+esc(EXAMPLES[cat])+'</small>'+(count?tag('اخترتم '+ar(count),true):'')+'</span></button>';
 }).join('');
 const extras=q.a.filter(([id])=>I[id]?.cat==='misc').map(([id,l])=>optionHTML(q,id,l)).join('');
 return '<div class="axis-grid'+(state.examples?' examples-on':'')+'">'+cells+'</div>'+(extras?'<div class="options two-col other-topics">'+extras+'</div>':'');
}
function menuStep(q){
 const {axes,page,answer}=state.ui;
 const cat=currentAxis(),inAxis=answer.some(id=>I[id]?.cat===cat);
 const next=page+1<axes.length;
 return {
   title:cat?'ما الذي تلاحظونه في هذا المحور؟':q.t,
   subject:cat?CATS[cat]:'',
   progress:cat?'المحور '+ar(page+1)+' من '+ar(axes.length):'',
   hint:cat?'اختاروا ما ينطبق على عملكم.':'يمكنكم اختيار أكثر من محور.',
   canAdvance:next,
   active:!!cat,skip:!!cat&&!inAxis,
   caption:cat&&next?'المحور التالي':!cat&&next?'عرض التفاصيل':'متابعة'
 };
}
function moveAxis(page){
 state.ui.page=page;state.ui.undo=null;newScreen();
}
function skipAxis(){
 const {axes,page}=state.ui;
 if(!currentAxis()||state.ui.answer.some(id=>I[id]?.cat===currentAxis()))return;
 state.ui.axes=axes.filter((_,i)=>i!==page);
 if(page<state.ui.axes.length)return moveAxis(page);
 if(!state.ui.answer.length&&atAddedMenu())return cancelEdit();
 if(state.ui.answer.length&&state.ui.answer.some(id=>!state.ui.parked.includes(id))){
   state.ui.page=page-1;
   return submitCurrent('submit');
 }
 moveAxis(-1);
}

function renderQuestion(model){
 const q=model.next;
 if(!q)return '<div class="q-card"><div class="warn">تعذّر عرض السؤال التالي. أعد تحميل الصفحة للمحاولة من جديد.</div></div>';
 const menu=q.menu?menuStep(q):null;
 const strength=q.key==='strength';
 const subject=menu?.subject||q.who;
 let selected=state.ui.answer.filter(v=>q.a.some(o=>o[0]===v));
 if(selected.length!==state.ui.answer.length)state.ui.answer=selected;
 if(q.parkable)state.ui.parked=state.ui.parked.filter(id=>selected.includes(id));
 else state.ui.parked=[];
 const allParked=q.parkable&&selected.length>0&&state.ui.parked.length>=selected.length;
 const valid=menu?.canAdvance&&!menu.skip||(!menu?.skip&&Flow.valid(q,selected)&&!allParked);
 const reuseOk=!!(q.previous&&Flow.valid(q,q.previous.answer));
 const parkedDescription=q.key==='unclear'&&state.ui.parked.includes('other');
 const showText=!parkedDescription&&Flow.allowsText(q.key,selected,model.safety);
 const blockedText=!parkedDescription&&!showText&&(Flow.detailGuard(q.key,selected)||Flow.allowsText(q.key,selected,[]));
 const hints=[];
 const last=model.hist.at(-1);
 const firstNotice=last?.menu||last?.key==='infoQ'||last?.key==='set_trust';
 const safeguards=firstNotice?model.safety.map(k=>D.safeguards[k]).filter(note=>note&&note!==q.note):[];
 if(menu)hints.push(menu.hint);
 else if(q.multi&&!strength&&q.key!=='skillsQ')hints.push('اختاروا كل ما ينطبق.');
 if(q.hint)hints.push(q.hint);
 const section=q.section==='البداية'?'التشخيص المجاني':(q.section||'التشخيص المجاني');
 const opts=menu?renderMenu(q):strength?renderStrengths(q):'<div class="options'+(q.a.length>4?' two-col':'')+'">'+q.a.map(([id,label])=>optionHTML(q,id,label)).join('')+'</div>';
 const pin=q.parkable&&(selected.length>0||state.ui.axes.length>0);
 const showReview=selected.length>1||allParked||selected.length===1&&menu&&!menu.active;
 const caption=menu?.caption||(q.key==='growth'&&model.general&&!model.issues.length&&!state.ui.answer.some(i=>['3','4'].includes(i))?'عرض النتيجة':'متابعة');
 // Only offer the shortcut when choosing it answers the very next question.
 const study=pin&&valid&&!menu?.canAdvance&&Flow.read(Flow.submit(state.history,selected,{
   parked:state.ui.parked,expand:state.ui.expand,text:state.ui.text
 })).next?.key==='intent';
 const submit=study?'<button type="button" class="btn" data-action="continue-study">متابعة لفهم المشكلة</button>'+
   '<button type="button" class="btn-link" data-action="submit">تنفيذ أو مساعدة أخرى</button>':
   '<button type="button" class="btn" data-action="submit"'+(valid?'':' disabled')+'>'+caption+'</button>';
 let parkBox='';
 if(pin&&showReview){
  const canPark=selected.length>1||allParked;
  parkBox='<div class="park-box" id="picked-topics"'+(state.review?'':' hidden')+'><strong>اختياراتكم</strong>'+
  (canPark?'<p class="hint">يمكنكم تأجيل موضوع ليظهر في الخلاصة دون تقييم، أو إزالته تمامًا. أبقوا موضوعًا واحدًا على الأقل للمتابعة.</p>':'')+
  '<div class="park-chips">'+selected.map(id=>{
   const on=state.ui.parked.includes(id);
   const label=esc(q.a.find(([key])=>key===id)[1]);
   const park=canPark?'<button type="button" class="park-chip'+(on?' parked':'')+'" data-action="toggle-park" data-id="'+esc(id)+'" aria-label="'+(on?'إلغاء تأجيل ':'تأجيل ')+label+'" aria-pressed="'+on+'">'+(on?'إلغاء التأجيل':'تأجيل')+'</button>':'';
   return '<div class="selected-topic"><span>'+label+'</span>'+park+
    '<button type="button" class="btn-link" data-action="remove-topic" data-id="'+esc(id)+'" aria-label="إزالة '+label+'">إزالة</button></div>';
  }).join('')+'</div></div>';
 }
 const previous=q.previous;
 const prevBox=previous?'<div class="reuse-box"><span>إجابتكم السابقة عن «'+esc(previous.label)+'»</span><strong>'+
  esc(previous.answer.map(v=>q.a.find(o=>o[0]===v)[1]).join('، '))+'</strong>'+
  (previous.text?'<p>'+esc(previous.text)+'</p>':'')+'<span><button type="button" class="btn-outline" data-action="reuse"'+(reuseOk?'':' disabled')+'>'+
  (previous.text?'استخدام الإجابة والوصف هنا أيضًا':'تنطبق الإجابة نفسها هنا')+'</button></span></div>':'';
 const textLabel=q.key==='effects'?'صفوا الأثر الآخر (اختياري)':q.key==='unclear'?'صفوا الموقف الآخر (اختياري)':q.key==='otherKind'?'صفوا ما تلاحظونه باختصار (اختياري)':'وضّحوا باختصار ما تقصدونه (اختياري)';
 const textBox=showText?'<div class="extra-text"><label for="extra-text">'+textLabel+'</label><span class="hint" id="text-hint">تجنّبوا الأسماء والمعلومات الحساسة. سيظهر الوصف في الخلاصة.</span><textarea id="extra-text" aria-describedby="text-hint" maxlength="140" rows="2" placeholder="١٤٠ حرفًا كحدّ أقصى">'+esc(state.ui.text)+'</textarea></div>':'';
 const errBox=state.error?'<div class="warn" id="form-error" role="alert" tabindex="-1">'+esc(state.error)+'</div>':'';
 const editHint=state.editing&&state.history.length===state.editing.index&&state.editing.original.length>state.history.length+1?
  '<div class="notice">سنحتفظ بالإجابات التي ما زالت تنطبق، ونطلب ما يلزم فقط.</div>':'';
 const back=state.history.length?'<button type="button" class="btn-outline" data-action="back">رجوع خطوة</button>':'';
 const secondary=state.editing?back+'<button type="button" class="btn-link" data-action="cancel-edit">إلغاء التعديل والعودة إلى الخلاصة</button>':
  back+(state.history.length?'<button type="button" class="btn-link" data-action="restart">إعادة البدء</button>':'');
 const undoBox=state.ui.undo?'<div class="notice between"><span role="status">أُلغي اختيار سابق لتعارضه مع الإجابة الجديدة.</span><button class="btn-outline" type="button" data-action="undo-choice">استعادة الاختيارات السابقة</button></div>':'';
 return '<article class="q-card">'+
  '<div class="q-top"><span class="eyebrow">'+esc(section)+'</span><span class="q-step">'+(menu?.progress||'سؤال '+ar(model.hist.length+1))+'</span></div>'+
  (subject?'<p class="q-lead'+(menu?' axis-subject':'')+'" id="q-subject">'+esc(subject)+'</p>':'')+
  '<h2 class="q-title" id="q-title" tabindex="-1"'+(subject?' aria-describedby="q-subject"':'')+'>'+esc(menu?.title||q.t)+'</h2>'+
  editHint+
  safeguards.map(note=>'<div class="warn">'+esc(note)+'</div>').join('')+
  (q.note?'<div class="notice">'+esc(q.note)+'</div>':'')+
  (menu&&!menu.active?'<div class="menu-hint"><p class="hint">'+esc(hints.join(' '))+'</p><button type="button" class="btn-link" data-action="examples" aria-pressed="'+!!state.examples+'">'+(state.examples?'إخفاء الأمثلة':'أمثلة على المحاور')+'</button></div>':
   hints.length?'<p class="hint">'+esc(hints.join(' '))+'</p>':'')+
  prevBox+opts+undoBox+parkBox+textBox+
  (blockedText?'<p class="hint" role="status">لحماية الخصوصية، نكتفي بالاختيارات ونحجب الأوصاف المكتوبة عن الخلاصة والطباعة.</p>':'')+errBox+
  (allParked&&!menu?.canAdvance?'<div class="warn" role="status">للمتابعة، ألغوا تأجيل أحد الموضوعات أو اختاروا موضوعًا آخر.</div>':'')+
  (pin?'<div class="choice-bar'+(study?' has-study':'')+'">'+(menu?.skip?'<button type="button" class="btn-outline" data-action="skip-axis">تجاوز هذا المحور</button>':submit)+
    (parkBox?'<button type="button" class="btn-link" aria-controls="picked-topics" aria-expanded="'+state.review+'" data-action="review-selection">'+(state.review?'إغلاق الاختيارات':'مراجعة الاختيارات')+'</button>':'')+
    '<span class="hint'+(study&&!showReview?' visually-hidden':'')+'" role="status">'+(selected.length?'للمراجعة الآن '+ar(selected.length-state.ui.parked.length):'عدد المحاور '+ar(state.ui.axes.length))+'</span></div>':'')+
  '<div class="actions">'+
   '<div class="actions-main">'+(pin?'':submit)+
   (q.defer?'<button type="button" class="btn-outline" data-action="defer">تأجيل هذا الموضوع</button>':'')+'</div>'+
   '<div class="actions-secondary">'+secondary+'</div>'+
  '</div>'+
 '</article>';
}

// The public page has no team decision, booking or pricing step.
const outcomes={
 review:{title:'موضوعات تستحق المراجعة',step:'راجعوا آخر موقف مع مَن شارك فيه وحدّدوا ما اتّضح وما يحتاج إلى تحقّق.'},
 ask:{title:'ما يحتاج إلى توضيح',step:'إذا لم يتّضح المطلوب بعد، قد يفيدكم لقاء استيضاح مجاني قصير مع فريق مُنجد.'},
 out:{title:'خارج نطاق التشخيص',step:'يمكنكم الاستعانة بجهة متخصّصة في هذا الجانب عند الحاجة.'},
 later:{title:'مؤجّل باختياركم',step:'لم نقيّم المؤجّل. للعودة إليه، افتحوا «مراجعة الإجابات وتعديلها» وعدّلوا الاختيار الذي أجّلتموه.'},
 none:{title:'لا تظهر حاجة الآن',step:'لا تشير هذه الواقعة وحدها إلى حاجة لتشخيص أعمق.'}
};

function renderSubject(row){
 const facts=row.facts.map(f=>'<span>'+esc(f)+'</span>').join('');
 const boundary=row.external.length?'<div class="boundary">'+(row.partial?'<b>خارج نطاق التشخيص</b> ':'')+esc(row.external.join(' '))+'</div>':'';
 return '<div class="result-item"><strong>'+esc(row.label)+'</strong>'+
  (facts?'<div class="facts">'+facts+'</div>':'')+boundary+'</div>';
}

const Results=globalThis.MunjidResults;
const signalPaths={
 issue:'M12 7v6 M12 17h.01 M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Z',
 risk:'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3Z M12 9v4 M12 17h.01',
 improve:'M5 18 18 5 M7 5h11v11',good:'m4 12 5 5L20 6',
 unknown:'M6 12h12'
};
function signalIcon(id){
 return '<svg class="signal-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="'+signalPaths[id]+'"/></svg>';
}
function badge(id,title){
 return '<span class="status-badge signal-'+id+'">'+signalIcon(id)+esc(title||Results.statuses[id].title)+'</span>';
}
function cardTitle(card){
 const row=card.items[0].row;
 if(card.status==='risk')return card.items.some(i=>i.flags.includes('risk')&&i.risk?.kind!=='concern')?'عامل خطر':'خطر محتمل';
 if(card.status!=='unknown'||!row||card.items.some(i=>i.row?.state!==row.state))return Results.statuses[card.status].title;
 return ({later:'مؤجّل',out:'خارج النطاق',none:'لا حاجة الآن',ask:'يحتاج توضيحًا'})[row.state]||'غير محسوم';
}
function renderItem(item,primary,open){
 const {row,risk}=item;
 const combined=risk&&item.flags.includes('issue');
 const labels=item.flags.filter(id=>id!=='risk').map(id=>badge(id,row&&id==='unknown'?(row.state==='review'?'يحتاج تحقّقًا':outcomes[row.state]?.title):null)).join('');
 const riskBadge=badge('risk',risk?.kind==='concern'?'خطر محتمل':'عامل خطر');
 const shown=combined?{...row,facts:row.facts.filter(f=>!risk.signs.includes(f))}:row;
 const detail=shown?renderSubject(shown):'<strong>'+esc(item.label)+'</strong>'+(item.explanation?'<p class="hint">'+esc(item.explanation)+'</p>':'');
 const extra=combined?'<div class="row">'+riskBadge+'</div><div class="facts">'+risk.signs.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>':'';
 const consequence=risk?.consequence?'<p class="risk-note">'+esc(risk.consequence)+'</p>':'';
 const checkTitle=primary&&open?'الخطوة التالية':'سؤال للتحقّق';
 const check=row?.check?'<p class="check-question'+(primary&&!open?' no-print':'')+'"><b>'+checkTitle+'</b> '+esc(row.check)+'</p>':'';
 return '<div class="signal-item"><div class="row">'+(labels||(risk?riskBadge:badge('risk','عامل خطر')))+'</div>'+detail+extra+consequence+check+'</div>';
}
function renderBoard(board,model){
 const {statuses}=Results;
 const active=Object.keys(statuses).filter(id=>board.counts[id]);
 const countLabels={issue:'مشكلة',risk:'خطر',improve:'تحسين',good:'قوة',unknown:'دون تقييم'};
 const counts=active.map(id=>'<div class="stat signal-'+id+'" role="listitem"><b>'+ar(board.counts[id])+'</b><span>'+countLabels[id]+'</span></div>').join('');
 const tiles=board.cards.map(card=>{
   const other=card.flags.slice(1);
   const more=other.map(id=>statuses[id].title).join('، ');
   const icons=other.map(id=>'<span class="mini-signal signal-'+id+'">'+signalIcon(id)+'</span>').join('');
   const secondary=other.length?'<span class="additional-signals" role="img" title="'+esc(more)+'" aria-label="وفي المحور أيضًا '+esc(more)+'">'+icons+'</span>':'';
   return '<button type="button" class="axis-card signal-'+card.status+'" data-action="open-card" data-id="'+card.id+
     '" aria-expanded="'+(state.card===card.id)+'" aria-controls="panel-'+card.id+'">'+
     '<span class="tile-top"><strong>'+esc(SHORT[card.id]||card.title)+'</strong><span class="tile-more" aria-hidden="true">‹</span></span>'+
     '<span class="tile-status">'+badge(card.status,cardTitle(card))+secondary+'</span></button>';
 }).join('');
 const panels=board.cards.map(card=>{
   const available=model.general&&D.qs.menu.a.some(([id])=>I[id]?.cat===card.id&&!model.selected.includes(id)&&I[id].cat!=='misc');
   const action=available?'<button type="button" class="btn-outline no-print" data-action="expand-summary" data-id="'+card.id+'">إضافة تفاصيل لهذا المحور</button>':'';
   return '<section class="axis-details signal-'+card.status+'" id="panel-'+card.id+'" aria-labelledby="title-'+card.id+'"'+(state.card===card.id?'':' hidden')+'>'+
    '<div class="between"><h3 tabindex="-1" id="title-'+card.id+'">'+esc(card.title)+'</h3><button type="button" class="btn-link no-print" data-action="close-card" data-id="'+card.id+'">إغلاق</button></div>'+
    card.items.map(item=>renderItem(item,!!item.row?.check&&item.row.check===board.suggestion?.question,state.card===card.id)).join('')+action+'</section>';
 }).join('');
 const key=Object.keys(statuses).map(id=>'<div>'+badge(id)+'<span>'+esc(statuses[id].definition)+'</span></div>').join('');
 return '<section class="diagnosis-board" aria-label="مؤشّرات المحاور">'+
  (board.cards.length>1?'<div class="stats" role="list" aria-label="عدد المحاور حسب الإشارة الأبرز">'+counts+'</div>':'')+
  '<div class="board-caption"><span>اختاروا محورًا لعرض التفاصيل.</span>'+
  '<button type="button" class="btn-link" data-action="legend" aria-expanded="'+!!state.legend+'" aria-controls="legend">ماذا تعني الألوان؟</button></div>'+
  '<div class="legend" id="legend"'+(state.legend?'':' hidden')+'>'+key+'<p>يُحسب كل محور مرة واحدة بحسب أبرز إشارة. تعرض الرموز الصغيرة إشارات أخرى في المحور نفسه. الألوان تصف إجاباتكم ولا تحدّد السبب أو شدّة المشكلة.</p></div>'+
  '<div class="board-grid" data-count="'+board.cards.length+'">'+tiles+'</div>'+panels+'</section>';
}
function renderSummary(model){
 const s=Flow.summary(model),board=Results.build(model,s);
 const groups=Object.keys(outcomes).filter(key=>s.group.some(g=>g.key===key));
 const main=groups.find(key=>key!=='later')||groups[0];
 const start=board.suggestion;
 const next=start?.question||(main?outcomes[main].step:s.intro);
 const topic=start?' · '+esc(SHORT[start.id]||'موضوع آخر'):'';
 const answers=model.hist.map((h,i)=>{
  const ans=!h.answer.length?'أجّلتم هذا الموضوع':h.labels.join('، ');
  let extra='';
  if(h.parked?.length)extra+='<div class="hint">مؤجّل · '+esc(h.parked.map(id=>h.labels[h.answer.indexOf(id)]).join('، '))+'</div>';
  if(h.skipped?.length)extra+='<div class="hint">تجاوزتم · '+esc(h.skipped.map(id=>D.strengthAreas.find(a=>a[0]===id)[2]).join('، '))+'</div>';
  if(h.study)extra+='<div class="hint">اخترتم المتابعة لفهم المشكلة.</div>';
  if(h.reused)extra+=' '+tag('أُعيد استخدام الإجابة');
  if(h.text)extra+='<div class="hint">وصف إضافي · '+esc(h.text)+'</div>';
  return '<li>'+(h.who?'<div class="hint">'+esc(h.who)+'</div>':'')+'<strong>'+ar(i+1)+'. '+esc(h.t)+'</strong><div class="answer">'+esc(ans)+'</div>'+extra+
    '<button type="button" class="btn-link" data-action="edit-answer" data-id="'+i+'" aria-label="تعديل إجابة السؤال '+ar(i+1)+'">تعديل الإجابة</button></li>';
 }).join('');
 const safety=s.safety.map(w=>'<div class="warn"><strong>تنبيه حماية</strong> '+esc(w)+'</div>').join('');
 const effects=s.effects.length?'<section class="effect-strip"><h3>الأثر العام</h3><div class="row">'+s.effects.map(e=>tag(e)).join('')+'</div></section>':'';
 const context=board.context.length?'<details class="context-box"><summary>ملاحظات من إجاباتكم</summary><ul>'+board.context.map(c=>'<li>'+esc(c)+'</li>').join('')+'</ul></details>':'';
 const expand=(model.general?model.canAdd:model.canExpand)?'<button type="button" class="btn-outline no-print" data-action="expand-summary">'+
  (model.general?'اختيار محاور للتفصيل':'إضافة مراجعة عامة')+'</button>':'';
 const showInPanel=start?.fromTopic&&state.card===start.id;
 const step=showInPanel?(expand?'<div class="more-actions no-print">'+expand+'</div>':''):
  '<section class="next-step"><h3>الخطوة التالية'+topic+'</h3><p>'+esc(next)+'</p>'+expand+'</section>';
 return '<article class="q-card summary-card">'+

  '<h2 class="q-title" id="q-title" tabindex="-1">خلاصة إجاباتكم</h2>'+
  '<p class="result-lead">قراءة أولية من إجاباتكم. لا تُرسل إلى الفريق إلا إذا اخترتم «طلب خدمة» أدناه.</p>'+
  safety+
  (model.hiddenDescription?'<p class="hint">حجبنا الوصف المكتوب عن الخلاصة والطباعة لحماية الخصوصية.</p>':'')+
  renderBoard(board,model)+effects+context+step+
  '<details class="answers-review"><summary><span>مراجعة الإجابات وتعديلها</span><span class="hint">'+ar(model.hist.length)+' إجابات</span></summary><div class="answers-body"><ol class="answers-list">'+answers+'</ol></div></details>'+
  '<div class="actions no-print"><div class="actions-main"><button type="button" class="btn" data-action="print">طباعة الخلاصة</button><button type="button" class="btn-outline" data-action="back">تعديل آخر إجابة</button></div><div class="actions-secondary"><button type="button" class="btn-link" data-action="restart">إعادة البدء</button><a class="btn-link" href="index.html#services">العودة إلى الخدمات</a></div></div>'+
  '<p class="hint no-print">لن تُحفظ الإجابات عند إغلاق الصفحة أو تحديثها. تشمل الطباعة تفاصيل جميع المحاور. راجعوها قبل المشاركة.</p>'+
 '</article>';
}

function render(){
 const app=document.getElementById('app');
 const model=currentModel();
 app.innerHTML=model.done?renderSummary(model):renderQuestion(model);
 globalThis.MunjidReport?.update(model.done?model:null);
 if(state.focus){
  state.focus=false;
  requestAnimationFrame(()=>{
   const el=document.getElementById('form-error')||document.getElementById('q-title');
   if(el)el.focus({preventScroll:true});
   if(state.scroll){state.scroll=false;const card=app.querySelector('.q-card');if(card)card.scrollIntoView({block:'start'})}
  });
 }
}

// Preserve only answers still attached to the same situation. A change of
// subject, a new effect or an earlier answer changing the question ends replay.
function beginEdit(index,kind='answer'){
 const original=state.history;
 state.editing={index,kind,original,before:currentModel()};
}
function comparable(step){
 return [step.id,step.answer,step.parked,step.defer,!!step.study];
}
// The scope of a reported effect only changes with actual difficulties or
// a changed effect. A new precaution, skipped area or copy edit is independent.
function effectContext(model){
 const current=model.issues.filter(x=>x.mode==='now'&&!['later','out','none'].includes(x.state));
 return JSON.stringify([
   current.map(x=>[x.key,x.tx,x.delay,x.rolesKnown,x.extraEffort,x.answers.map(h=>[h.key,h.answer])]),
   model.hist.find(h=>h.key==='effects')?.answer
 ]);
}
function replayUnchanged(hist){
 const edit=state.editing;
 if(!edit)return hist;
 const {original,index,before}=edit;
 if(hist.length===index+1&&hist.every((v,i)=>sameResponse(v,original[i])))return original;
 let model=Flow.read(hist);
 const previous=before.hist;
 const selected=key=>list=>list.find(h=>h.key===key)?.answer.join();
 const intent=list=>list.some(x=>x.study)?'study':selected('intent')(list);
 const sameEntry=selected('start')(previous)===selected('start')(model.hist);
 if(!sameEntry)return hist;
 while(model.next){
   const q=model.next;
   const i=previous.findIndex(h=>h.id===q.id);
   if(i<0)break;
   const prior=original[i],h=previous[i];
   if(h.who!==q.who||h.t!==q.t||h.deferred&&!q.defer||!h.deferred&&!Flow.valid(q,prior.answer))break;
   const remaining=q.key==='strength'&&h.answer.includes('none')&&h.skipped.length>0;
   if(!remaining&&h.labels.some((label,j)=>q.a.find(([id])=>id===h.answer[j])?.[1]!==label))break;
   if(prior.reuse&&(!q.previous||q.previous.answer.join()!==prior.answer.join()||(q.previous.text||'')!==prior.text))break;
   if(prior.parked.length&&!q.parkable)break;
   const sameIntent=intent(previous.slice(0,i))===intent(model.hist);
   const old=original.slice(0,i),same=(a,b)=>JSON.stringify(a.map(comparable))===JSON.stringify(b.map(comparable));
   let reuse=same(hist,old);
   if(['goals','strength','growth','generalMenu'].includes(q.key))reuse=true;
   if(['intent','unclear'].includes(q.key)){
     const subjects=list=>list.filter(h=>h.menu||h.key==='unclear');
     reuse=same(subjects(model.hist),subjects(previous.slice(0,i)));
   }
   if(q.key==='goalCheck')reuse=selected('goals')(previous)===selected('goals')(model.hist);
   if(q.issue&&!['approver','refer'].includes(q.key)&&sameIntent){
     const belongs=x=>x.id.startsWith(q.issue+'/');
     reuse=same(hist.filter(belongs),old.filter(belongs));
   }
   if(['effects','approver','refer','roles'].includes(q.key)){
     reuse=effectContext(model)===effectContext(Flow.read(old));
   }
   if(!reuse)break;
   const next=hist.concat(prior),replayed=Flow.read(next);
   if(replayed.unused)break;
   hist=next;model=replayed;
 }
 return hist;
}
function atAddedMenu(){
 return state.editing?.kind==='expand'&&state.history.length===state.editing.menuAt;
}
function cancelEdit(){
 state.history=state.editing.original;state.editing=null;
 resetUi();newScreen();
}
function expandSummary(cat){
 const model=currentModel();
 if(!model.done)return;
 const key=model.general?'strength':'menu';
 const index=model.hist.findLastIndex(x=>x.key===key||model.general&&x.key==='generalMenu');
 if(index<0)return;
 beginEdit(index,'expand');
 const changed=state.history.slice(0,index).concat({...state.history[index],expand:true});
 resetUi();
 state.history=replayUnchanged(changed);
 const q=currentModel().next;
 if(q?.menu){
   state.editing.menuAt=state.history.length;
   if(cat&&axisItems(q,cat).length){state.ui.axes=[cat];state.ui.page=0}
 }
 newScreen();
}
function focusAction(action,id){
 requestAnimationFrame(()=>{
   const b=[...document.querySelectorAll('[data-action="'+action+'"]')].find(el=>!id||el.dataset.id===id);
   b?.focus({preventScroll:true});
 });
}
function retainUndo(){
 const {undo,...previous}=state.ui;
 return previous;
}

function submitCurrent(mode){
 const model=currentModel();
 if(model.done)return;
 const q=model.next;
 try{
  let hist;
  if(mode==='defer'){
   if(!q.defer)throw Error('لا يمكن تأجيل هذا السؤال.');
   hist=Flow.submit(state.history,[],{defer:true});
   // Only Back can restore this unfinished answer. It is not an assessment response.
   hist.at(-1).draft=state.ui;
  }else if(mode==='reuse'){
   if(!q.previous||!Flow.valid(q,q.previous.answer))throw Error('لا يمكن استخدام الإجابة السابقة هنا.');
   hist=Flow.submit(state.history,q.previous.answer.slice(),{reuse:true});
  }else{
   const extra={skipped:state.ui.skipped,expand:state.ui.expand,study:mode==='study'};
   if(q.parkable){
    const parked=state.ui.parked.filter(id=>state.ui.answer.includes(id));
    if(parked.length>=state.ui.answer.length)throw Error('أبقوا موضوعًا واحدًا على الأقل غير مؤجّل.');
    if(parked.length)extra.parked=parked.slice();
   }
   if(Flow.allowsText(q.key,state.ui.answer,model.safety))extra.text=state.ui.text;
   hist=Flow.submit(state.history,state.ui.answer.slice(),extra);
   if(q.menu)Object.assign(hist.at(-1),{axes:state.ui.axes.slice(),page:state.ui.page});
  }
  if(state.editing){
   hist=replayUnchanged(hist);
   if(Flow.read(hist).done)state.editing=null;
  }
  state.history=hist;resetUi();newScreen();
 }catch(err){
  state.error=err.message||'تعذّر الانتقال.';
  state.focus=true;state.scroll=true;render();
 }
}

document.addEventListener('click',e=>{
 const t=e.target.closest('[data-action]');
 if(!t)return;
 const action=t.dataset.action;
 if(action==='open-card'||action==='close-card'){
  const id=t.dataset.id;
  state.card=action==='open-card'&&state.card!==id?id:null;
  render();
  requestAnimationFrame(()=>{
   const target=state.card?document.getElementById('title-'+id):document.querySelector('[data-action="open-card"][data-id="'+id+'"]');
   target?.focus({preventScroll:true});target?.scrollIntoView({block:state.card?'start':'nearest'});
  });
  return;
 }
 if(action==='examples'){
  state.examples=!state.examples;render();focusAction(action);return;
 }
 if(action==='legend'){
  state.legend=!state.legend;render();focusAction(action);return;
 }
 if(action==='clear-search'){
  state.query='';render();
  document.getElementById('topic-search')?.focus();
  return;
 }
 if(action==='remove-topic'){
  const id=t.dataset.id;
  if(!state.ui.answer.includes(id))return;
  state.ui.answer=state.ui.answer.filter(v=>v!==id);
  state.ui.parked=state.ui.parked.filter(v=>v!==id);
  state.ui.undo=null;state.error='';render();
  requestAnimationFrame(()=>{
    const el=document.querySelector('.park-box:not([hidden]) .selected-topic button')||document.getElementById('topic-search')||document.getElementById('q-title');
    el?.focus();
  });
  return;
 }
 if(action==='toggle-axis'){
  const id=t.dataset.id,q=currentModel().next;
  if(!q?.menu||!axisItems(q,id).length)return;
  const {axes,answer}=state.ui,was=axes.includes(id);
  const prev=retainUndo();
  state.ui.axes=was?axes.filter(v=>v!==id):axes.concat(id);
  state.ui.answer=answer.filter(v=>!q.solo.includes(v)&&(!was||I[v].cat!==id));
  state.ui.parked=state.ui.parked.filter(v=>state.ui.answer.includes(v));
  state.ui.undo=answer.length!==state.ui.answer.length?prev:null;
  state.error='';render();focusAction(action,id);return;
 }
 if(action==='skip-axis'){skipAxis();return}
 if(action==='all-strengths'){
  const skipped=skippedStrengths();
  const available=strengthIds.filter(id=>!skipped.includes(id));
  const reset=available.every(id=>state.ui.answer.includes(id));
  state.ui.answer=(reset?[]:available).concat(state.ui.answer.filter(id=>id==='6'));
  if(!available.length)state.ui.skipped=[];
  state.ui.undo=null;
  render();focusAction(action);return;
 }
 if(action==='skip-strength'){
  const id=t.dataset.id;
  if(!strengthIds.includes(id))return;
  const skipped=skippedStrengths();
  state.ui.skipped=skipped.includes(id)?skipped.filter(v=>v!==id):skipped.concat(id);
  state.ui.answer=state.ui.answer.filter(v=>v!==id&&v!=='7');
  if(state.ui.skipped.length===strengthIds.length&&!state.ui.answer.includes('6'))state.ui.answer=['7'];
  state.ui.undo=null;render();focusAction(action,id);return;
 }
 if(action==='expand-summary'){expandSummary(t.dataset.id);return}
 if(action==='toggle-opt'){
  const model=currentModel();if(model.done)return;
  const q=model.next,id=t.dataset.id;
  const {answer}=state.ui;
  const updated=Flow.toggle(q,answer,id);
  const solo=q.solo?.includes(id)&&updated.includes(id);
  state.ui.undo=q.multi&&(answer.some(v=>v!==id&&!updated.includes(v))||solo&&(state.ui.axes.length||state.ui.skipped.length))?retainUndo():null;
  if(solo){
    state.ui.axes=[];state.ui.page=-1;
    if(q.key!=='strength'||id!=='none')state.ui.skipped=[];
  }
  if(q.key==='strength'){
    // Naming one strength after "unable to assess" leaves every other aspect unknown.
    const skipped=answer.includes('7')&&!['7','none'].includes(id)?strengthIds:state.ui.skipped;
    state.ui.skipped=id==='none'&&skipped.length===strengthIds.length?[]:skipped.filter(v=>!updated.includes(v));
  }
  state.ui.answer=updated;
  if(q.parkable)state.ui.parked=state.ui.parked.filter(x=>state.ui.answer.includes(x));
  state.error='';render();
  focusAction(action,id);
  return;
 }
 if(action==='undo-choice'&&state.ui.undo){
  state.ui=state.ui.undo;
  state.focus=true;state.scroll=true;render();return;
 }
 if(action==='review-selection'){
  state.review=!state.review;render();
  if(!state.review){focusAction(action);return}
  const selected=document.querySelector('.park-box');
  selected?.querySelector('button')?.focus({preventScroll:true});
  selected?.scrollIntoView({block:'start'});return;
 }
 if(action==='toggle-park'){
  state.ui.undo=null;
  const id=t.dataset.id;if(!state.ui.answer.includes(id))return;
  state.ui.parked=state.ui.parked.includes(id)?state.ui.parked.filter(x=>x!==id):state.ui.parked.concat(id);
  render();
  requestAnimationFrame(()=>{const b=[...document.querySelectorAll('[data-action="toggle-park"]')].find(x=>x.dataset.id===id);if(b)b.focus({preventScroll:true})});
  return;
 }
 if(action==='continue-study'){submitCurrent('study');return}
 if(action==='submit'){
  if(state.ui.page+1<state.ui.axes.length){moveAxis(state.ui.page+1);return}
  submitCurrent('submit');return;
 }
 if(action==='defer'){submitCurrent('defer');return}
 if(action==='reuse'){submitCurrent('reuse');return}
 if(action==='edit-answer'){
  const index=Number(t.dataset.id);
  if(!state.history[index]||!currentModel().done)return;
  beginEdit(index);
  restoreStep(index);return;
 }
 if(action==='cancel-edit'&&state.editing){cancelEdit();return}
 if(action==='back'){
  if(currentAxis()){moveAxis(state.ui.page-1);return}
  if(atAddedMenu()){cancelEdit();return}
  restoreStep(state.history.length-1);return;
 }
 if(action==='restart'){globalThis.MunjidReport?.reset();state.history=[];state.editing=null;resetUi();state.focus=true;state.scroll=true;render();return}
 if(action==='print'){window.print();return}
});

document.addEventListener('input',e=>{
 if(e.target?.id==='topic-search'){
  const q=currentModel().next;
  if(!q?.menu)return;
  state.query=e.target.value.slice(0,70);
  // Keep the original input in place so mobile keyboards and composition survive filtering.
  document.getElementById('topic-results').innerHTML=menuResults(q);
 }
 if(e.target&&e.target.id==='extra-text')state.ui.text=e.target.value;
});

render();
})();
