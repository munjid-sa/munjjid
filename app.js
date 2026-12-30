// نافذة النماذج في الصفحة الرئيسية.
(function(){
'use strict';
const $=id=>document.getElementById(id);
const drawer=$('drawer');
const VIEWS={
 service:['طلب خدمة','عبّئ بياناتك، وسنتواصل معك لنرتب التشخيص العميق.'],
 partner:['نموذج طلب الشراكة','عبّئ بياناتك، وسنتواصل معك لمناقشة الشراكة.']
};
let mounted='';
document.querySelectorAll('[data-open]').forEach(b=>b.addEventListener('click',()=>{
 const kind=b.dataset.open;
 // Reopening the same form keeps what was typed. A finished form starts again.
 if(mounted!==kind||!$('dBody').querySelector('form')){window.MunjidForms.mount($('dBody'),kind);mounted=kind}
 [$('dTitle').textContent,$('dLead').textContent]=VIEWS[kind];
 drawer.showModal();$('dBody').scrollTop=0;
 $('dBody').querySelector('input,select')?.focus();
}));
$('close').addEventListener('click',()=>drawer.close());
drawer.addEventListener('click',e=>{if(e.target===drawer)drawer.close()});
})();
