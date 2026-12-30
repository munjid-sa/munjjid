{
const root=document.documentElement;
if(root.classList.contains('js')){
 // hero entrance, in order
 ['.hero .logo','.hero .kicker','.hero h1','.hero .lead','.hero .ctas'].forEach((q,i)=>{const e=document.querySelector(q);if(e){e.classList.add('h-in');e.style.setProperty('--d',(120+i*140)+'ms')}});
 const GROUPS=['.story>*','.vm article','.method>div','.why-text>*','.signs','.svc-head>*','.side','.journey .wrap>h2','.steps li','.scope','.free-head>*','.paths>div','.partners .row>div','.faq>div','.cta .wrap>*'];
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12,rootMargin:'0px 0px -6% 0px'});
 const scan=()=>GROUPS.forEach(q=>{let i=0;document.querySelectorAll(q).forEach(el=>{if(el.classList.contains('rv'))return;el.classList.add('rv');el.style.setProperty('--d',Math.min(i++,6)*90+'ms');io.observe(el)})});
 scan();
 const steps=document.querySelector('.steps');if(steps)io.observe(steps);
 // gentle parallax on the hero
 const boat=document.querySelector('.boat-wrap'),rings=[...document.querySelectorAll('.ring')];let tick=false,boatReady=false;
 if(boat)boat.addEventListener('animationend',()=>{boat.style.animation='none';boat.style.opacity='1';boatReady=true});
 addEventListener('scroll',()=>{if(tick)return;tick=true;requestAnimationFrame(()=>{const y=Math.min(scrollY,900);if(boat&&boatReady)boat.style.transform=`translate(${-y*.06}px,${y*.18}px)`;rings.forEach((r,i)=>r.style.transform=`translateY(${y*(.08+i*.06)}px)`);tick=false})},{passive:true});
}
}
