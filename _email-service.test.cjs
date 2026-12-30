// Run with node --test. Google services are replaced by local stand-ins; no mail is sent.
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs')
function service({quota=100,failTo}={}){
  const sent=[],store={}
  const ctx={console:{error(){}},
    MailApp:{getRemainingDailyQuota:()=>quota,sendEmail:m=>{if(m.to===failTo)throw Error('bad address');sent.push(m)}},
    LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
    CacheService:{getScriptCache:()=>({get:k=>store[k]??null,put:(k,v)=>{store[k]=v}})},
    Utilities:{base64EncodeWebSafe:x=>x,computeDigest:(_,x)=>x,DigestAlgorithm:{SHA_256:1}},
    ContentService:{MimeType:{JSON:1},createTextOutput:t=>({setMimeType:()=>JSON.parse(t)})}}
  vm.runInNewContext(fs.readFileSync(__dirname+'/email-service/Code.gs','utf8'),ctx)
  return {sent,post:d=>ctx.doPost({postData:{contents:typeof d==='string'?d:JSON.stringify(d)}})}
}
const TEAM='munjid.sa@gmail.com',email='visitor@example.com'
const contact={name:'اسم',phone:'0500000000',email,company:'شركة'}
test('التجربة ترسل للمستخدم فقط ولا تصل للفريق',()=>{
  const s=service();assert.ok(s.post({kind:'trial',fields:{email},report:'تقرير'}).ok)
  assert.deepEqual(s.sent.map(m=>m.to),[email])
})
test('طلب الخدمة يصل للفريق مع التقرير ويؤكد للمستخدم',()=>{
  const s=service();assert.ok(s.post({kind:'service',fields:contact,report:'تقرير',consent:true}).ok)
  assert.deepEqual(s.sent.map(m=>m.to),[TEAM,email])
  assert.ok(s.sent[0].body.includes('0500000000')&&s.sent[0].body.includes('تقرير'));assert.equal(s.sent[0].replyTo,email)
})
test('طلب الشراكة يتطلب الحقول والموافقة',()=>{
  const s=service(),fields={...contact,type:'أخرى',expertise:'أ',how:'ب'}
  assert.equal(s.post({kind:'partner',fields}).ok,false)
  assert.equal(s.post({kind:'partner',fields:{...fields,how:''},consent:true}).ok,false)
  assert.equal(s.sent.length,0);assert.ok(s.post({kind:'partner',fields,consent:true}).ok);assert.equal(s.sent.length,2)
})
test('يرفض البيانات غير الصالحة',()=>{
  const s=service()
  for(const d of ['{',{kind:'constructor',fields:{email}},{kind:'trial',fields:{email:'a@b.co,c@d.co'},report:'x'},{kind:'trial',fields:{email}}])assert.equal(s.post(d).ok,false)
  assert.ok(s.post({kind:'trial',fields:{email},report:'x',website:'bot'}).ok);assert.equal(s.sent.length,0)
})
test('يحد من التكرار ويزيل الروابط ويهرّب النص',()=>{
  const s=service(),d={kind:'trial',fields:{email},report:'<b>عرض</b> https://spam.example/x وأيضًا spam.shop'}
  for(let i=0;i<3;i++)assert.ok(s.post(d).ok)
  assert.equal(s.post(d).error,'limit')
  assert.ok(!/spam/.test(s.sent[0].body)&&!s.sent[0].htmlBody.includes('<b>'))
})
test('فشل رسالة التأكيد لا يضيع الطلب، وانتهاء الحد يظهر كانشغال',()=>{
  const s=service({failTo:email});assert.ok(s.post({kind:'service',fields:contact,consent:true}).ok);assert.equal(s.sent.length,1)
  assert.equal(service({quota:0}).post({kind:'trial',fields:{email},report:'x'}).error,'busy')
})
