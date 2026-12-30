// نماذج منجد: إرسال التقرير فقط، وطلب الخدمة، وطلب الشراكة.
(function(){
'use strict';
const CFG=window.MUNJID||{};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const EMAIL=/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]{2,}$/;
const name=['name','الاسم الكامل',{req:1,auto:'name'}];
const phone=['phone','رقم الجوال',{req:1,type:'tel',auto:'tel',ltr:1}];
const email=['email','البريد الإلكتروني',{req:1,type:'email',auto:'email',ltr:1}];
const KINDS={
 trial:{button:'أرسل التقرير إلى بريدي',cls:'navy',fields:[email],
  done:['أرسلنا التقرير إلى بريدك','شكرًا لتجربتك منجد.']},
 service:{button:'إرسال طلب الخدمة',subject:'طلب خدمة من موقع منجد',
  consent:'أوافق على استخدام بياناتي للتواصل معي بشأن طلبي، وفق',
  fields:[name,phone,email,
   ['company','اسم الشركة',{req:1,auto:'organization'}],
   ['size','عدد الموظفين',{options:['1 إلى 10','11 إلى 50','51 إلى 250','أكثر من 250']}],
   ['times','المواعيد المفضلة للتواصل',{hint:'مثال: الأحد أو الثلاثاء صباحًا'}],
   ['need','وصف مختصر لاحتياجك',{area:1}]],
  done:['وصلنا طلبك','سنتواصل معك قريبًا لترتيب التشخيص العميق.']},
 partner:{button:'إرسال طلب الشراكة',subject:'طلب شراكة من موقع منجد',
  consent:'أوافق على استخدام بياناتي للتواصل معي بشأن طلب الشراكة، وفق',
  fields:[
   ['type','نوع الشريك',{req:1,options:['خبير أو مستشار','شركة أو جهة','حاضنة أو مسرّعة أو مجتمع ريادي','أخرى'],wide:1}],
   name,['org','اسم الجهة (إن وجدت)',{auto:'organization'}],['role','المسمى الوظيفي',{auto:'organization-title'}],phone,email,
   ['city','المدينة أو نطاق العمل',{}],
   ['expertise','مجال خبرتك أو الخدمات التي تقدمها',{req:1,area:1}],
   ['how','كيف تريد التعاون مع منجد؟',{req:1,area:1}],
   ['link','رابط الموقع أو حساب LinkedIn (اختياري)',{ltr:1,wide:1}]],
  done:['شكرًا لك، وصلنا طلب الشراكة','سنتواصل معك قريبًا.']}
};

function control(kind,[key,label,o]){
 const id=kind+'-'+key;
 const attrs=`id="${id}" name="${key}"${o.req?' required':''} aria-describedby="${id}-e"${o.ltr?' dir="ltr"':''}${o.auto?` autocomplete="${o.auto}"`:''}${o.hint?` placeholder="${esc(o.hint)}"`:''}`;
 const box=o.options?`<select ${attrs}><option value="">اختر</option>${o.options.map(x=>`<option>${esc(x)}</option>`).join('')}</select>`:
  o.area?`<textarea ${attrs} maxlength="1000" rows="3"></textarea>`:`<input type="${o.type||'text'}" maxlength="160" ${attrs}>`;
 return `<div class="m-f${o.area||o.wide?' wide':''}"><label for="${id}">${esc(label)}${o.req?' <em aria-hidden="true">*</em>':''}</label>${box}<span class="m-err" id="${id}-e"></span></div>`;
}

async function send(payload){
 const stop=new AbortController(),t=setTimeout(()=>stop.abort(),30000);
 try{
  // A plain-text body avoids a preflight request, which Apps Script does not answer.
  const res=await fetch(CFG.endpoint,{method:'POST',body:JSON.stringify(payload),signal:stop.signal});
  const out=await res.json();
  if(!out.ok)throw Error(out.error||'failed');
 }finally{clearTimeout(t)}
}

const ERRORS={limit:'وصلتنا طلبات كثيرة من هذا البريد. حاول مرة أخرى بعد ساعة.',busy:'خدمة الإرسال مشغولة الآن. حاول مرة أخرى لاحقًا.'};

function mount(el,kind,opts={}){
 const K=KINDS[kind],getReport=opts.report||(()=>'');
 el.innerHTML=`<form class="m-form" novalidate>
  <div class="${K.fields.length>1?'m-two':''}">${K.fields.map(f=>control(kind,f)).join('')}</div>
  <div class="m-trap" aria-hidden="true"><label>اترك هذا الحقل فارغًا<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
  ${K.consent?`<div><label class="m-consent"><input type="checkbox" name="consent" required aria-describedby="${kind}-consent-e"><span>${K.consent} <a href="privacy.html" target="_blank" rel="noopener">سياسة الخصوصية</a>. <em aria-hidden="true">*</em></span></label><span class="m-err" id="${kind}-consent-e"></span></div>`:''}
  <p class="m-err" data-form-error role="alert"></p>
  <button class="btn ${K.cls||''}" type="submit">${K.button}</button></form>`;
 const form=el.firstElementChild,button=form.querySelector('[type=submit]'),formError=form.querySelector('[data-form-error]');
 const problem=input=>{
  if(input.type==='checkbox')return input.required&&!input.checked?'الموافقة مطلوبة لإرسال الطلب.':'';
  const v=input.value.trim();
  if(input.required&&!v)return 'هذا الحقل مطلوب.';
  if(v&&input.type==='email'&&!EMAIL.test(v))return 'تأكد من كتابة البريد الإلكتروني كاملًا.';
  if(v&&input.type==='tel'&&v.replace(/[^0-9٠-٩]/g,'').length<9)return 'تأكد من كتابة رقم الجوال كاملًا.';
  return '';
 };
 const check=input=>{
  const p=problem(input),slot=document.getElementById(input.getAttribute('aria-describedby'));
  if(p)input.setAttribute('aria-invalid','true');else input.removeAttribute('aria-invalid');
  if(slot)slot.textContent=p;
  return !p;
 };
 const inputs=[...form.querySelectorAll('[aria-describedby]')];
 form.addEventListener('input',e=>{if(e.target.hasAttribute('aria-invalid'))check(e.target)});

 function finish(title,text,extra=''){
  el.innerHTML=`<div class="m-done" tabindex="-1" role="status"><h3>${esc(title)}</h3><p>${esc(text)}</p>${extra}</div>`;
  el.firstElementChild.focus();
 }
 // Without a mail service the page must not claim that anything was sent.
 function manual(fields,report){
  const lines=K.fields.filter(([k])=>fields[k]).map(([k,l])=>`${l}: ${fields[k]}`);
  const text=kind==='trial'?report:[K.subject,...lines,...(report?['',report]:[])].join('\n');
  const to=kind==='trial'?fields.email:CFG.email;
  const subject=kind==='trial'?'تقرير التشخيص المجاني من منجد':K.subject;
  const link=body=>`mailto:${encodeURIComponent(to).replace('%40','@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const phone=kind==='trial'?'':String(CFG.whatsapp||'').replace(/\D/g,'');
  const chat=body=>`https://wa.me/${phone}?text=${encodeURIComponent(body)}`;
  // Long links are cut or refused by some apps.
  const fits=phone?chat(text).length<6000:link(text).length<1900;
  const mailFits=link(text).length<1900,app=phone?'واتساب':'البريد';
  const main=phone?`<a class="${fits?'btn':'m-plain'}" target="_blank" rel="noopener" href="${esc(fits?chat(text):'https://wa.me/'+phone)}">${fits?'إرسال عبر واتساب':'فتح واتساب'}</a>`:
   `<a class="${fits?'btn':'m-plain'}" href="${esc(link(fits?text:'الصق النص هنا'))}">فتح البريد</a>`;
  const other=phone&&mailFits?`<a class="m-plain" href="${esc(link(text))}">فتح البريد</a>`:'';
  finish(kind==='trial'?'تقريرك جاهز':'طلبك جاهز، وبقيت خطوة الإرسال',
   (fits?`اضغط «${phone?'إرسال عبر واتساب':'فتح البريد'}» ثم أرسل الرسالة.`:`انسخ النص، ثم افتح ${app} والصقه في الرسالة وأرسلها.`)+(kind==='trial'?'':` أو راسلنا على ${CFG.email}`),
   `<pre></pre><div class="m-row">${fits?'':'<button type="button" class="btn" data-copy>نسخ النص</button>'}${main}${other}${fits?'<button type="button" class="m-plain" data-copy>نسخ النص</button>':''}</div>`);
  el.querySelector('pre').textContent=text;
  el.querySelector('[data-copy]').onclick=async e=>{
   const b=e.currentTarget;
   try{await navigator.clipboard.writeText(text);b.textContent='تم النسخ'}catch(_){b.textContent='حدّد النص وانسخه يدويًا'}
  };
 }

 form.addEventListener('submit',async e=>{
  e.preventDefault();formError.textContent='';
  const bad=inputs.filter(i=>!check(i));
  if(bad.length){bad[0].focus();return}
  const data=new FormData(form),fields={};
  for(const [k] of K.fields)fields[k]=String(data.get(k)||'').trim();
  const report=getReport();
  if(!CFG.endpoint)return manual(fields,report);
  button.disabled=true;button.textContent='جارٍ الإرسال…';
  try{
   await send({kind,fields,report,consent:!!data.get('consent'),website:data.get('website')});
   finish(K.done[0],(kind==='service'&&report?'أرسلنا التقرير إلى بريدك. ':'')+K.done[1]);
  }catch(err){
   formError.textContent=ERRORS[err.message]||`تعذّر الإرسال. بياناتك ما زالت هنا، حاول مرة أخرى أو راسلنا على ${CFG.email}`;
   button.disabled=false;button.textContent=K.button;
  }
 });
}

// Footer contact details come from config.js on every page.
document.querySelectorAll('[data-contact]').forEach(el=>{
 const wa=String(CFG.whatsapp||'').replace(/\D/g,'');
 el.insertAdjacentHTML('afterbegin',`<a href="mailto:${esc(CFG.email)}" dir="ltr">${esc(CFG.email)}</a>${wa?`<a href="https://wa.me/${wa}">واتساب <bdi dir="ltr">+${wa}</bdi></a>`:''}`);
});
document.querySelectorAll('[data-year]').forEach(el=>{el.textContent=new Date().getFullYear()});
window.MunjidForms={mount};
})();
