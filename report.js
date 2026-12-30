// يحوّل خلاصة التشخيص إلى تقرير نصي، ويعرض خياري «تجربة فقط» و«طلب خدمة» بعد إكمال الأسئلة.
(function(){
'use strict';
const Results=globalThis.MunjidResults,Flow=globalThis.MunjidFlow;
const box=document.getElementById('finish');
let current=null,shown=false;

function text(model){
 const s=Flow.summary(model),board=Results.build(model,s),out=['تقرير التشخيص المجاني من منجد',''];
 for(const w of s.safety)out.push('تنبيه: '+w,'');
 for(const card of board.cards){
  out.push('■ '+card.title);
  for(const item of card.items){
   const label=item.row?item.row.label:item.label;
   out.push('- '+label+' ('+item.flags.map(f=>Results.statuses[f].title).join('، ')+')');
   for(const f of item.row?.facts||[])out.push('   • '+f);
   for(const x of item.row?.external||[])out.push('   • '+x);
   if(item.explanation)out.push('   '+item.explanation);
   if(item.risk?.consequence)out.push('   '+item.risk.consequence);
   if(item.row?.check)out.push('   سؤال للتحقق: '+item.row.check);
  }
  out.push('');
 }
 if(s.effects.length)out.push('الأثر العام: '+s.effects.join('، '),'');
 if(board.context.length)out.push('ملاحظات من إجاباتك:',...board.context.map(c=>'- '+c),'');
 if(board.suggestion)out.push('الخطوة التالية: '+board.suggestion.question,'');
 out.push('هذا التقرير أولي ومبني على إجاباتك. أما التشخيص العميق فيعتمد على أدلة من داخل شركتك، نتحقق منها معك قبل أي قرار.');
 return out.join('\n');
}
function update(model){
 current=model;
 if(!model){box.hidden=true;return}
 box.hidden=false;
 if(shown)return; // Keep what the visitor typed while they review the summary.
 shown=true;
 const report=()=>current?text(current):'';
 window.MunjidForms.mount(document.getElementById('trialForm'),'trial',{report});
 window.MunjidForms.mount(document.getElementById('serviceForm'),'service',{report});
}
function reset(){shown=false}
globalThis.MunjidReport={update,reset,text};
})();
